import { Column, Entity, JoinColumn, ManyToOne } from 'typeorm';
import { RevisionItem } from '../../course/entity/revisionItem.js';
import type { QuestionContent } from '../../question/questionContent.js';
import { Quiz } from './quiz.entity.js';

export type QuizContent = Pick<
  Quiz,
  | 'lessonId'
  | 'title'
  | 'type'
  | 'timeLimitSeconds'
  | 'passPercent'
  | 'isRequired'
> & { questions: QuestionContent[] };

@Entity('quiz_revisions')
export class QuizRevision extends RevisionItem<QuizContent> {
  @Column({ type: 'uuid', nullable: true, name: 'quizId' })
  targetId: string | null;

  @ManyToOne(() => Quiz, { nullable: true })
  @JoinColumn({ name: 'quizId' })
  quiz: Quiz | null;
}
