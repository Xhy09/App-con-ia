import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn } from 'typeorm';

@Entity({ name: 'attachments' })
export class Attachment {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column()
  filename: string;

  @Column()
  contentType: string;

  @Column()
  path: string;

  @Column({ nullable: true })
  invoiceId: string;

  @CreateDateColumn()
  uploadedAt: Date;
}
