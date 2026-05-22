import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn } from 'typeorm';

@Entity({ name: 'model_responses' })
export class ModelResponse {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ nullable: true })
  invoiceId: string;

  @Column({ nullable: true })
  processingRunId: string;

  @Column({ type: 'varchar', length: 64 })
  model: string;

  @Column({ type: 'text' })
  prompt: string;

  @Column({ type: 'text' })
  rawResponse: string;

  @Column({ type: 'jsonb', nullable: true })
  parsedJson: Record<string, unknown> | null;

  @CreateDateColumn()
  createdAt: Date;
}
