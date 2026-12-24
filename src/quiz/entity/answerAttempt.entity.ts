import { Entity, JoinColumn, ManyToOne, Unique } from 'typeorm';
import { AnswerColumns } from '../../question/entity/answerColumns.js';
import { QuizAttempt } from './quizAttempt.entity.js';
import { QuizQuestion } from './quizQuestion.entity.js';

@Entity('answer_attempts')
@Unique(['attemptId', 'questionId'])
export class AnswerAttempt extends AnswerColumns {
  @ManyToOne(() => QuizAttempt)
  @JoinColumn({ name: 'attemptId' })
  attempt: QuizAttempt;

  @ManyToOne(() => QuizQuestion)
  @JoinColumn({ name: 'questionId' })
  question: QuizQuestion;
}
