import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Invoice, InvoiceStatus } from '../../entities/invoice.entity';
import { Attachment } from '../../entities/attachment.entity';
import { OcrResult } from '../../entities/ocr-result.entity';
import { ProcessingRun, ProcessingRunStatus } from '../../entities/processing-run.entity';
import { ModelResponse } from '../../entities/model-response.entity';
import { UploadInvoiceDto } from './dto/upload-invoice.dto';
import { createHash } from 'crypto';
import * as fs from 'fs';
import { execFile } from 'child_process';
import { promisify } from 'util';
import { z } from 'zod';

const execFileAsync = promisify(execFile);

const invoiceExtractionSchema = z.object({
  total: z.preprocess(
    (value) => (typeof value === 'string' ? Number(value.replace(',', '.')) : value),
    z.number().finite().nonnegative().nullable(),
  ),
  establecimiento: z.string().trim().min(1).nullable(),
  fecha: z.string().trim().min(1).nullable(),
  emisor: z.string().trim().min(1).nullable(),
  numero_factura: z.string().trim().min(1).nullable(),
  impuestos: z.preprocess(
    (value) => (typeof value === 'string' ? Number(value.replace(',', '.')) : value),
    z.number().finite().nonnegative().nullable(),
  ),
});

type InvoiceExtraction = z.infer<typeof invoiceExtractionSchema>;

@Injectable()
export class InvoicesService {
  private readonly logger = new Logger(InvoicesService.name);

  constructor(
    @InjectRepository(Invoice) private invoicesRepo: Repository<Invoice>,
    @InjectRepository(Attachment) private attachmentsRepo: Repository<Attachment>,
    @InjectRepository(OcrResult) private ocrResultsRepo: Repository<OcrResult>,
    @InjectRepository(ProcessingRun) private processingRunsRepo: Repository<ProcessingRun>,
    @InjectRepository(ModelResponse) private modelResponsesRepo: Repository<ModelResponse>,
  ) {}

  async createFromUpload(file: Express.Multer.File, body: UploadInvoiceDto) {
    // compute input hash for idempotency
    const fileBuffer = fs.readFileSync(file.path);
    const hash = createHash('sha256').update(fileBuffer).update(JSON.stringify(body || {})).digest('hex');

    if (!fileBuffer || fileBuffer.length === 0) {
      this.safeUnlink(file.path);
      throw new BadRequestException({ message: 'Empty file', errorType: 'invalid_file' });
    }

    const existingRun = await this.processingRunsRepo.findOne({ where: { inputHash: hash } });
    if (existingRun) {
      this.safeUnlink(file.path);

      if (existingRun.status === ProcessingRunStatus.COMPLETED) {
        return this.getInvoiceResult(existingRun.invoiceId, { reuse: true, processingRunId: existingRun.id });
      }

      if (existingRun.status === ProcessingRunStatus.PROCESSING) {
        throw new ConflictException({
          message: 'Processing already in progress for this input',
          errorType: 'processing_in_progress',
          processingRunId: existingRun.id,
        });
      }

      existingRun.attempts += 1;
      existingRun.status = ProcessingRunStatus.PROCESSING;
      existingRun.errorMessage = null;
      existingRun.errorType = null;
      existingRun.lastAttemptAt = new Date();
      await this.processingRunsRepo.save(existingRun);

      const invoice = await this.invoicesRepo.findOne({ where: { id: existingRun.invoiceId } });
      if (!invoice) {
        throw new NotFoundException({ message: 'Invoice not found for existing run', errorType: 'missing_invoice' });
      }

      const attachment = await this.attachmentsRepo.findOne({
        where: { invoiceId: existingRun.invoiceId },
        order: { uploadedAt: 'DESC' },
      });

      if (!attachment) {
        throw new NotFoundException({ message: 'Attachment not found for existing run', errorType: 'missing_attachment' });
      }

      return this.processPipeline({ invoice, attachment, hash, run: existingRun });
    }

    // create invoice stub
    const invoice = this.invoicesRepo.create({
      invoiceNumber: body.invoiceNumber || null,
      providerId: null,
      categoryId: null,
      issuedAt: body.issuedAt ? new Date(body.issuedAt) : null,
      totalAmount: body.totalAmount || null,
      taxAmount: null,
      status: InvoiceStatus.PENDING,
    });

    const saved = await this.invoicesRepo.save(invoice);

    const attachment = this.attachmentsRepo.create({
      filename: file.filename,
      contentType: file.mimetype,
      path: file.path,
      invoiceId: saved.id,
    });
    await this.attachmentsRepo.save(attachment);

    try {
      const ocrText = await this.runTesseract(file.path);
      await this.ocrResultsRepo.save(
        this.ocrResultsRepo.create({
          invoiceId: saved.id,
          rawText: ocrText,
          ocrConfidence: null,
          ocrEngine: 'tesseract',
        }),
      );


    const processingRun = this.processingRunsRepo.create({
      inputHash: hash,
      invoiceId: saved.id,
      status: ProcessingRunStatus.PROCESSING,
      attempts: 1,
      lastAttemptAt: new Date(),
    });
    await this.processingRunsRepo.save(processingRun);

    return this.processPipeline({ invoice: saved, attachment, hash, run: processingRun });
  }

  async getInvoiceResult(id: string, options?: { reuse?: boolean; processingRunId?: string }) {
    const invoice = await this.invoicesRepo.findOne({ where: { id } });
    if (!invoice) {
      throw new NotFoundException({ message: 'Invoice not found', errorType: 'missing_invoice' });
    }

    const attachment = await this.attachmentsRepo.findOne({ where: { invoiceId: id }, order: { uploadedAt: 'DESC' } });
    const ocrResult = await this.ocrResultsRepo.findOne({ where: { invoiceId: id }, order: { createdAt: 'DESC' } });
    const processingRun = options?.processingRunId
      ? await this.processingRunsRepo.findOne({ where: { id: options.processingRunId } })
      : await this.processingRunsRepo.findOne({ where: { invoiceId: id }, order: { createdAt: 'DESC' } });
    const modelResponse = processingRun
      ? await this.modelResponsesRepo.findOne({ where: { processingRunId: processingRun.id } })
      : null;

    return {
      invoice,
      attachment,
      ocrResult,
      processingRun,
      modelResponse,
      reused: options?.reuse || false,
    };
  }

  private async processPipeline(params: {
    invoice: Invoice;
    attachment: Attachment;
    hash: string;
    run: ProcessingRun;
  }) {
    const { invoice, attachment, hash, run } = params;

    try {
      const ocrText = await this.runTesseract(attachment.path);
      const trimmedOcr = ocrText.trim();
      if (!trimmedOcr) {
        throw new UnprocessableEntityException({ message: 'OCR returned empty text', errorType: 'empty_input' });
      }
      if (!/[0-9]/.test(trimmedOcr)) {
        throw new UnprocessableEntityException({ message: 'OCR text seems out of scope', errorType: 'out_of_scope' });
      }

      await this.ocrResultsRepo.save(
        this.ocrResultsRepo.create({
          invoiceId: invoice.id,
          rawText: trimmedOcr,
          ocrConfidence: null,
          ocrEngine: 'tesseract',
        }),
      );

      const { raw, prompt, model } = await this.callOllama(trimmedOcr);
      let parsed: InvoiceExtraction | null = null;
      try {
        parsed = this.parseAndValidate(raw);
      } catch (error) {
        await this.modelResponsesRepo.save(
          this.modelResponsesRepo.create({
            invoiceId: invoice.id,
            processingRunId: run.id,
            model,
            prompt,
            rawResponse: raw,
            parsedJson: null,
          }),
        );
        throw error;
      }

      await this.modelResponsesRepo.save(
        this.modelResponsesRepo.create({
          invoiceId: invoice.id,
          processingRunId: run.id,
          model,
          prompt,
          rawResponse: raw,
          parsedJson: parsed,
        }),
      );

      this.validateExtractionOrThrow(parsed);

      await this.invoicesRepo.update(invoice.id, {
        invoiceNumber: parsed.numero_factura || invoice.invoiceNumber,
        issuedAt: parsed.fecha ? new Date(parsed.fecha) : invoice.issuedAt,
        totalAmount: parsed.total !== null ? String(parsed.total) : invoice.totalAmount,
        taxAmount: parsed.impuestos !== null ? String(parsed.impuestos) : invoice.taxAmount,
        status: InvoiceStatus.PROCESSED,
      });

      await this.processingRunsRepo.update(run.id, {
        status: ProcessingRunStatus.COMPLETED,
        errorMessage: null,
        errorType: null,
      });

      return this.getInvoiceResult(invoice.id, { processingRunId: run.id });
    } catch (error: any) {
      const errorInfo = this.normalizeProcessingError(error);
      this.logger.warn(`Processing failed: ${errorInfo.errorType} - ${errorInfo.message}`);

      await this.processingRunsRepo.update(run.id, {
        status: ProcessingRunStatus.FAILED,
        errorType: errorInfo.errorType,
        errorMessage: errorInfo.message,
      });
      await this.invoicesRepo.update(invoice.id, { status: InvoiceStatus.FAILED });

      throw errorInfo.exception;
    }
      return {
        invoiceId: saved.id,
        processingHash: hash,
        status: 'ocr_done',
        ocrTextPreview: ocrText.slice(0, 200),
      };
    } catch (error: any) {
      await this.invoicesRepo.update(saved.id, { status: InvoiceStatus.FAILED });
      return {
        invoiceId: saved.id,
        processingHash: hash,
        status: 'ocr_failed',
        error: error?.message || 'OCR failed',
      };
    }
  }

  private async runTesseract(filePath: string): Promise<string> {
    const lang = process.env.OCR_LANG || 'eng';
    const args = [filePath, 'stdout', '--oem', '1', '--psm', '6', '-l', lang];
    try {
      const { stdout } = await execFileAsync('tesseract', args, { maxBuffer: 10 * 1024 * 1024 });
      return stdout || '';
    } catch (error) {
      throw new ServiceUnavailableException({ message: 'OCR failed', errorType: 'ocr_failed' });
    }
  }

  private buildPrompt(ocrText: string): string {
    return [
      'You are a strict JSON extractor for invoice OCR text.',
      'Return ONLY a valid JSON object with these exact keys:',
      'total, establecimiento, fecha, emisor, numero_factura, impuestos',
      'Rules:',
      '- Use null when the value is missing, ambiguous, or contradictory.',
      '- Use decimals with dot. No currency symbols.',
      '- fecha must be ISO format YYYY-MM-DD when possible.',
      '- Do not include any extra keys, comments, or text outside JSON.',
      '',
      'OCR:',
      ocrText,
    ].join('\n');
  }

  private async callOllama(ocrText: string): Promise<{ raw: string; prompt: string; model: string }> {
    const baseUrl = process.env.OLLAMA_BASE_URL || 'http://localhost:11434';
    const model = process.env.OLLAMA_MODEL || 'llama3.1:8b';
    const prompt = this.buildPrompt(ocrText);

    let response: any;
    try {
      response = await (globalThis as any).fetch(`${baseUrl}/api/generate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ model, prompt, stream: false }),
      });
    } catch (error) {
      throw new ServiceUnavailableException({ message: 'Ollama not reachable', errorType: 'model_unavailable' });
    }

    if (!response.ok) {
      throw new ServiceUnavailableException({
        message: `Ollama error ${response.status}`,
        errorType: 'model_unavailable',
      });
    }

    const payload = await response.json();
    const raw = (payload?.response || '').trim();
    if (!raw) {
      throw new UnprocessableEntityException({ message: 'Empty model response', errorType: 'invalid_llm_output' });
    }

    return { raw, prompt, model };
  }

  private parseAndValidate(raw: string): InvoiceExtraction {
    const jsonText = this.extractJson(raw);
    let parsedData: unknown;
    try {
      parsedData = JSON.parse(jsonText);
    } catch (error) {
      throw new UnprocessableEntityException({ message: 'Invalid JSON from model', errorType: 'invalid_llm_output' });
    }

    const validation = invoiceExtractionSchema.safeParse(parsedData);
    if (!validation.success) {
      throw new UnprocessableEntityException({ message: 'Model JSON failed validation', errorType: 'invalid_llm_output' });
    }

    return validation.data;
  }

  private extractJson(raw: string): string {
    const start = raw.indexOf('{');
    const end = raw.lastIndexOf('}');
    if (start === -1 || end === -1 || end <= start) {
      throw new UnprocessableEntityException({ message: 'Model did not return JSON', errorType: 'invalid_llm_output' });
    }
    return raw.slice(start, end + 1);
  }

  private validateExtractionOrThrow(parsed: InvoiceExtraction) {
    const values = [
      parsed.total,
      parsed.establecimiento,
      parsed.fecha,
      parsed.emisor,
      parsed.numero_factura,
      parsed.impuestos,
    ];
    const hasAnyValue = values.some((value) => value !== null && value !== '');
    if (!hasAnyValue) {
      throw new UnprocessableEntityException({ message: 'Ambiguous or empty extraction', errorType: 'ambiguous' });
    }

    if (parsed.total !== null && parsed.impuestos !== null && parsed.impuestos > parsed.total) {
      throw new UnprocessableEntityException({ message: 'Contradictory totals', errorType: 'contradictory' });
    }
  }

  private normalizeProcessingError(error: any) {
    if (error?.getResponse && error?.getStatus) {
      const response = error.getResponse();
      return {
        errorType: response?.errorType || 'processing_failed',
        message: response?.message || error.message || 'Processing failed',
        exception: error,
      };
    }

    return {
      errorType: 'processing_failed',
      message: error?.message || 'Processing failed',
      exception: new UnprocessableEntityException({ message: error?.message || 'Processing failed', errorType: 'processing_failed' }),
    };
  }

  private safeUnlink(path: string) {
    try {
      if (path && fs.existsSync(path)) {
        fs.unlinkSync(path);
      }
    } catch (error) {
      this.logger.warn(`Failed to delete temp file: ${path}`);
    }
  }
}
