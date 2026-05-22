import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, UpdateDateColumn } from 'typeorm';

export enum InvoiceStatus {
  PENDING = 'pending',
  PROCESSED = 'processed',
  FAILED = 'failed',
}

@Entity({ name: 'invoices' })
export class Invoice {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ nullable: true })
  invoiceNumber: string;

  @Column({ nullable: true })
  providerId: string;

  @Column({ nullable: true })
  categoryId: string;

  @Column({ type: 'timestamp', nullable: true })
  issuedAt: Date;

  @Column({ type: 'decimal', precision: 12, scale: 2, nullable: true })
  totalAmount: string;

  @Column({ type: 'decimal', precision: 12, scale: 2, nullable: true })
  taxAmount: string;

  @Column({ type: 'varchar', length: 16, default: 'pending' })
  status: InvoiceStatus;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
