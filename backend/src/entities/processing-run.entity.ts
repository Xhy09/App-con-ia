import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, UpdateDateColumn, Index } from 'typeorm';

export enum ProcessingRunStatus {
  PROCESSING = 'processing',
  COMPLETED = 'completed',
  FAILED = 'failed',
}

@Entity({ name: 'processing_runs' })
export class ProcessingRun {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Index({ unique: true })
  @Column({ type: 'varchar', length: 64 })
  inputHash: string;

  @Column({ nullable: true })
  invoiceId: string;

  @Column({ type: 'varchar', length: 16, default: ProcessingRunStatus.PROCESSING })
  status: ProcessingRunStatus;

  @Column({ type: 'int', default: 1 })
  attempts: number;

  @Column({ type: 'varchar', length: 32, nullable: true })
  errorType: string;

  @Column({ type: 'text', nullable: true })
  errorMessage: string;

  @Column({ type: 'timestamp', nullable: true })
  lastAttemptAt: Date;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
