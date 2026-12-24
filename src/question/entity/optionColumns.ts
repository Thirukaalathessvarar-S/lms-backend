import {
  Column,
  CreateDateColumn,
  DeleteDateColumn,
  Index,
  PrimaryGeneratedColumn,
} from 'typeorm';

// The columns that quiz and exam options share
export abstract class OptionColumns {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Index()
  @Column({ type: 'uuid' })
  questionId: string;

  @Column({ type: 'int' })
  position: number;

  @Column({ type: 'text' })
  body: string;

  @Column({ type: 'boolean' })
  isCorrect: boolean;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;

  @DeleteDateColumn({ type: 'timestamptz' })
  deletedAt: Date | null;
}
