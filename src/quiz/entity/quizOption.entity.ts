import { Entity, JoinColumn, ManyToOne } from 'typeorm';
import { OptionColumns } from '../../question/entity/optionColumns.js';
import { QuizQuestion } from './quizQuestion.entity.js';

@Entity('quiz_options')
export class QuizOption extends OptionColumns {
  @ManyToOne(() => QuizQuestion)
  @JoinColumn({ name: 'questionId' })
  question: QuizQuestion;
}
