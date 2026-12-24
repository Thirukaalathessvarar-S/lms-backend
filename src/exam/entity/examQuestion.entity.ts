import { Column, Entity, Index, JoinColumn, ManyToOne } from 'typeorm';
import { numericTransformer } from '../../common/utils/numericTransformer.js';
import { QuestionColumns } from '../../question/entity/questionColumns.js';
import { Exam } from './exam.entity.js';

@Entity('exam_questions')
export class ExamQuestion extends QuestionColumns {
  @Index()
  @Column({ type: 'uuid', name: 'examId' })
  parentId: string;

  @ManyToOne(() => Exam)
  @JoinColumn({ name: 'examId' })
  exam: Exam;

  @Column({
    type: 'decimal',
    precision: 6,
    scale: 2,
    transformer: numericTransformer,
  })
  marks: number;
}
