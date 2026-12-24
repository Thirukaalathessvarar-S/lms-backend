import { Column, Entity, JoinColumn, ManyToOne } from 'typeorm';
import { RevisionItem } from '../../course/entity/revisionItem.js';
import type { QuestionContent } from '../../question/questionContent.js';
import { Exam } from './exam.entity.js';

export type ExamContent = Omit<
  Exam,
  'id' | 'courseId' | 'course' | 'createdAt' | 'updatedAt' | 'deletedAt'
> & { questions: QuestionContent[] };

@Entity('exam_revisions')
export class ExamRevision extends RevisionItem<ExamContent> {
  @Column({ type: 'uuid', nullable: true, name: 'examId' })
  targetId: string | null;

  @ManyToOne(() => Exam, { nullable: true })
  @JoinColumn({ name: 'examId' })
  exam: Exam | null;
}
