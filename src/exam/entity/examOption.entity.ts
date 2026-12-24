import { Entity, JoinColumn, ManyToOne } from 'typeorm';
import { OptionColumns } from '../../question/entity/optionColumns.js';
import { ExamQuestion } from './examQuestion.entity.js';

@Entity('exam_options')
export class ExamOption extends OptionColumns {
  @ManyToOne(() => ExamQuestion)
  @JoinColumn({ name: 'questionId' })
  question: ExamQuestion;
}
