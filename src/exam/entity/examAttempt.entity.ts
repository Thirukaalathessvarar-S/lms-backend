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
import type { ShownQuestion } from '../../question/utils/shownQuestion.js';
import { User } from '../../user/entity/user.entity.js';
import { Exam } from './exam.entity.js';

export enum ExamAttemptStatus {
  InProgress = 'in_progress',
  Submitted = 'submitted',
  Graded = 'graded',
  Published = 'published',
}

@Entity('exam_attempts')
@Index(['examId', 'studentId'])
@Index(['studentId', 'examId'], {
  unique: true,
  where: `"status" = 'in_progress'`,
})
export class ExamAttempt {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid' })
  examId: string;

  @ManyToOne(() => Exam)
  @JoinColumn({ name: 'examId' })
  exam: Exam;

  @Column({ type: 'uuid' })
  studentId: string;

  @ManyToOne(() => User)
  @JoinColumn({ name: 'studentId' })
  student: User;

  @Column({
    type: 'enum',
    enum: ExamAttemptStatus,
    default: ExamAttemptStatus.InProgress,
  })
  status: ExamAttemptStatus;

  @Column({ type: 'jsonb' })
  pickedOrder: ShownQuestion[];

  // A copy, so a later change to the exam does not change this attempt
  @Column({ type: 'int' })
  passPercent: number;

  @CreateDateColumn({ type: 'timestamptz' })
  startedAt: Date;

  @Column({ type: 'timestamptz' })
  deadlineAt: Date;

  @Column({ type: 'timestamptz', nullable: true })
  submittedAt: Date | null;

  @Column({
    type: 'decimal',
    precision: 5,
    scale: 2,
    nullable: true,
    transformer: nullableNumericTransformer,
  })
  scorePercent: number | null;

  @Column({ type: 'boolean', default: false })
  isPassed: boolean;

  @Column({ type: 'uuid', nullable: true })
  publishedById: string | null;

  @ManyToOne(() => User, { nullable: true })
  @JoinColumn({ name: 'publishedById' })
  publishedBy: User | null;

  @Column({ type: 'timestamptz', nullable: true })
  publishedAt: Date | null;
}
