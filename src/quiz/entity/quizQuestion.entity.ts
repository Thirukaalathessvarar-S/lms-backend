import { Column, Entity, Index, JoinColumn, ManyToOne } from 'typeorm';
import { QuestionColumns } from '../../question/entity/questionColumns.js';
import { Quiz } from './quiz.entity.js';

@Entity('quiz_questions')
export class QuizQuestion extends QuestionColumns {
  @Index()
  @Column({ type: 'uuid', name: 'quizId' })
  parentId: string;

  @ManyToOne(() => Quiz)
  @JoinColumn({ name: 'quizId' })
  quiz: Quiz;
}
