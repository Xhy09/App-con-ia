import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn } from 'typeorm';

@Entity({ name: 'ocr_results' })
export class OcrResult {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ nullable: true })
  invoiceId: string;

  @Column({ type: 'text' })
  rawText: string;

  @Column({ type: 'float', nullable: true })
  ocrConfidence: number;

  @Column({ type: 'varchar', length: 32 })
  ocrEngine: string;

  @CreateDateColumn()
  createdAt: Date;
}
