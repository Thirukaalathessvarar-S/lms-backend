import { Column, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from 'typeorm';
import { nullableNumericTransformer } from '../../common/utils/nullableNumericTransformer.js';
import { User } from '../../user/entity/user.entity.js';
import type { QuestionAnswer } from '../questionAnswer.js';

const POINTS_COLUMN = {
  type: 'decimal',
  precision: 12,
  scale: 6,
  nullable: true,
  transformer: nullableNumericTransformer,
} as const;

// The columns that quiz and exam answers share.
// `answer` and `points` are never changed by a penalty, so it can be removed.
export abstract class AnswerColumns {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid' })
  attemptId: string;

  @Column({ type: 'uuid' })
  questionId: string;

  // Empty when the student gave no answer
  @Column({ type: 'jsonb', nullable: true })
  answer: QuestionAnswer | null;

  // Empty until the answer is marked
  @Column(POINTS_COLUMN)
  points: number | null;

  @Column({ type: 'boolean', default: false })
  isFlagged: boolean;

  @Column(POINTS_COLUMN)
  suggestedPenaltyPoints: number | null;

  @Column({ type: 'text', nullable: true })
  suggestedReason: string | null;

  @Column({ type: 'uuid', nullable: true })
  suggestedById: string | null;

  @ManyToOne(() => User, { nullable: true })
  @JoinColumn({ name: 'suggestedById' })
  suggestedBy: User | null;

  @Column(POINTS_COLUMN)
  penaltyPoints: number | null;

  @Column({ type: 'text', nullable: true })
  penaltyReason: string | null;

  @Column({ type: 'uuid', nullable: true })
  penalisedById: string | null;

  @ManyToOne(() => User, { nullable: true })
  @JoinColumn({ name: 'penalisedById' })
  penalisedBy: User | null;

  @Column({ type: 'timestamptz', nullable: true })
  penalisedAt: Date | null;
}
