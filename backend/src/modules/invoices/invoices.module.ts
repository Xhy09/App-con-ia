import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Invoice } from '../../entities/invoice.entity';
import { Attachment } from '../../entities/attachment.entity';
import { OcrResult } from '../../entities/ocr-result.entity';
import { ProcessingRun } from '../../entities/processing-run.entity';
import { ModelResponse } from '../../entities/model-response.entity';
import { InvoicesController } from './invoices.controller';
import { InvoicesService } from './invoices.service';

@Module({
  imports: [TypeOrmModule.forFeature([Invoice, Attachment, OcrResult, ProcessingRun, ModelResponse])],
  controllers: [InvoicesController],
  providers: [InvoicesService],
})
export class InvoicesModule {}
