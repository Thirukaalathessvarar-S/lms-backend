import { Column, Entity, JoinColumn, ManyToOne } from 'typeorm';
import { RevisionItem } from '../../course/entity/revisionItem.js';
import { Assignment } from './assignment.entity.js';

export type AssignmentContent = Omit<
  Assignment,
  | 'id'
  | 'courseId'
  | 'course'
  | 'lesson'
  | 'unlockLesson'
  | 'dueAt'
  | 'cutOffAt'
  | 'createdAt'
  | 'updatedAt'
  | 'deletedAt'
> & {
  // Dates become text in a revision, because it is kept as JSON
  dueAt: Date | string;
  cutOffAt: Date | string | null;
};

@Entity('assignment_revisions')
export class AssignmentRevision extends RevisionItem<AssignmentContent> {
  @Column({ type: 'uuid', nullable: true, name: 'assignmentId' })
  targetId: string | null;

  @ManyToOne(() => Assignment, { nullable: true })
  @JoinColumn({ name: 'assignmentId' })
  assignment: Assignment | null;
}
