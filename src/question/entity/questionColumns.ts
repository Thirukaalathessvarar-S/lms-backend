import {
  Column,
  CreateDateColumn,
  DeleteDateColumn,
  PrimaryGeneratedColumn,
} from 'typeorm';
import type { QuestionSettings } from '../questionSettings.js';
import { QuestionType } from '../questionType.js';

// The columns that quiz and exam questions share.
// A live question is never changed in place: a change adds a new row and soft
// deletes the old one, so past attempts keep the question they were given.
export abstract class QuestionColumns {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  // The quiz or the exam
  abstract parentId: string;

  @Column({ type: 'int' })
  position: number;

  @Column({ type: 'text' })
  body: string;

  @Column({ type: 'enum', enum: QuestionType })
  type: QuestionType;

  @Column({ type: 'jsonb', default: {} })
  settings: QuestionSettings;

  @Column({ type: 'text', nullable: true })
  explanation: string | null;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;

  @DeleteDateColumn({ type: 'timestamptz' })
  deletedAt: Date | null;
}
