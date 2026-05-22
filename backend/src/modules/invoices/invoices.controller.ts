import { Controller, Post, UseInterceptors, UploadedFile, Body, BadRequestException, Get, Param } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { diskStorage } from 'multer';
import { extname } from 'path';
import { InvoicesService } from './invoices.service';
import { UploadInvoiceDto } from './dto/upload-invoice.dto';

@Controller('invoices')
export class InvoicesController {
  constructor(private readonly invoicesService: InvoicesService) {}

  @Post('upload')
  @UseInterceptors(
    FileInterceptor('image', {
      storage: diskStorage({
        destination: process.env.UPLOAD_DIR || './uploads',
        filename: (_, file, cb) => {
          const suffix = Date.now() + '-' + Math.round(Math.random() * 1e9);
          const ext = extname(file.originalname);
          cb(null, `${suffix}${ext}`);
        },
      }),
      limits: { fileSize: 5 * 1024 * 1024 }, // 5MB
      fileFilter: (_, file, cb) => {
        if (!file.mimetype.startsWith('image/')) {
          return cb(new BadRequestException('Only image files are allowed'), false as any);
        }
        cb(null, true as any);
      },
    }),
  )
  async uploadInvoice(@UploadedFile() file: Express.Multer.File, @Body() body: UploadInvoiceDto) {
    if (!file) {
      throw new BadRequestException('No image uploaded');
    }
    // basic incoming validation already via DTO/class-validator on body
    const result = await this.invoicesService.createFromUpload(file, body);
    return result;
  }

  @Get(':id/result')
  async getInvoiceResult(@Param('id') id: string) {
    return this.invoicesService.getInvoiceResult(id);
  }
}
