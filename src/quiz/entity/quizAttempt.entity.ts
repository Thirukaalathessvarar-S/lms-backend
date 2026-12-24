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
import { Quiz } from './quiz.entity.js';

export enum QuizAttemptStatus {
  InProgress = 'in_progress',
  Submitted = 'submitted',
}

@Entity('quiz_attempts')
@Index(['quizId', 'studentId'])
@Index(['studentId', 'quizId'], {
  unique: true,
  where: `"status" = 'in_progress'`,
})
export class QuizAttempt {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid' })
  quizId: string;

  @ManyToOne(() => Quiz)
  @JoinColumn({ name: 'quizId' })
  quiz: Quiz;

  @Column({ type: 'uuid' })
  studentId: string;

  @ManyToOne(() => User)
  @JoinColumn({ name: 'studentId' })
  student: User;

  @Column({
    type: 'enum',
    enum: QuizAttemptStatus,
    default: QuizAttemptStatus.InProgress,
  })
  status: QuizAttemptStatus;

  @Column({ type: 'jsonb' })
  shuffledOrder: ShownQuestion[];

  // A copy, so a later change to the quiz does not change this attempt
  @Column({ type: 'int' })
  passPercent: number;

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

  @CreateDateColumn({ type: 'timestamptz' })
  startedAt: Date;

  @Column({ type: 'timestamptz', nullable: true })
  submittedAt: Date | null;
}
