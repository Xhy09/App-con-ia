import { DataSourceOptions } from 'typeorm';
import { Invoice } from './entities/invoice.entity';
import { Attachment } from './entities/attachment.entity';
import { OcrResult } from './entities/ocr-result.entity';
import { ProcessingRun } from './entities/processing-run.entity';
import { ModelResponse } from './entities/model-response.entity';
import * as dotenv from 'dotenv';

dotenv.config({ path: '../.env' });

export const dataSourceOptions: DataSourceOptions = {
  type: 'postgres',
  host: process.env.DB_HOST || 'localhost',
  port: process.env.DB_PORT ? Number(process.env.DB_PORT) : 5432,
  username: process.env.DB_USER || 'postgres',
  password: process.env.DB_PASS || 'postgres',
  database: process.env.DB_NAME || 'invoices_db',
  entities: [Invoice, Attachment, OcrResult, ProcessingRun, ModelResponse],
  synchronize: true, // for development; switch to migrations in production
  logging: false,
};

export default dataSourceOptions;
