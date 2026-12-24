import { Column, Entity, JoinColumn, ManyToOne, Unique } from 'typeorm';
import { AnswerColumns } from '../../question/entity/answerColumns.js';
import { User } from '../../user/entity/user.entity.js';
import { ExamAttempt } from './examAttempt.entity.js';
import { ExamQuestion } from './examQuestion.entity.js';

@Entity('exam_answers')
@Unique(['attemptId', 'questionId'])
export class ExamAnswer extends AnswerColumns {
  @ManyToOne(() => ExamAttempt)
  @JoinColumn({ name: 'attemptId' })
  attempt: ExamAttempt;

  @ManyToOne(() => ExamQuestion)
  @JoinColumn({ name: 'questionId' })
  question: ExamQuestion;

  @Column({ type: 'text', nullable: true })
  feedback: string | null;

  // The teacher's browser ran the code again: true when it passed the same
  // tests that the student's browser reported
  @Column({ type: 'boolean', nullable: true })
  rerunPassed: boolean | null;

  @Column({ type: 'timestamptz', nullable: true })
  rerunAt: Date | null;

  // Set once a flagged answer was read and decided on
  @Column({ type: 'uuid', nullable: true })
  reviewedById: string | null;

  @ManyToOne(() => User, { nullable: true })
  @JoinColumn({ name: 'reviewedById' })
  reviewedBy: User | null;

  @Column({ type: 'timestamptz', nullable: true })
  reviewedAt: Date | null;
}
