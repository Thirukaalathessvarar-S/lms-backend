import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { nullableNumericTransformer } from '../../common/utils/nullableNumericTransformer.js';
import { User } from '../../user/entity/user.entity.js';

export enum PenaltySource {
  Quiz = 'quiz',
  Exam = 'exam',
}

export enum PenaltyAction {
  Applied = 'applied',
  Changed = 'changed',
  Removed = 'removed',
}

// The full history of penalties. Rows are only added, never changed or deleted.
@Entity('penalty_logs')
export class PenaltyLog {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'enum', enum: PenaltySource })
  source: PenaltySource;

  // A row of answer_attempts or exam_answers, depending on the source
  @Index()
  @Column({ type: 'uuid' })
  answerId: string;

  @Column({ type: 'uuid' })
  studentId: string;

  @ManyToOne(() => User)
  @JoinColumn({ name: 'studentId' })
  student: User;

  @Column({ type: 'enum', enum: PenaltyAction })
  action: PenaltyAction;

  @Column({
    type: 'decimal',
    precision: 12,
    scale: 6,
    nullable: true,
    transformer: nullableNumericTransformer,
  })
  penaltyPoints: number | null;

  @Column({ type: 'text', nullable: true })
  reason: string | null;

  @Column({ type: 'uuid' })
  changedById: string;

  @ManyToOne(() => User)
  @JoinColumn({ name: 'changedById' })
  changedBy: User;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;
}
