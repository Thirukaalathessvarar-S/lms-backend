import { Column, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from 'typeorm';
import { CourseRevision } from './courseRevision.entity.js';

export enum RevisionAction {
  Save = 'save',
  Delete = 'delete',
  Restore = 'restore',
}

// The columns that lesson, quiz, assignment and exam revisions share.
// A new item keeps the id of its revision row when it goes live, so other
// changes in the same revision can already point to it.
export abstract class RevisionItem<Content extends object> {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid' })
  revisionId: string;

  @ManyToOne(() => CourseRevision, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'revisionId' })
  revision: CourseRevision;

  // Only the changed fields. A new item has all of them.
  @Column({ type: 'jsonb', default: {} })
  content: Partial<Content>;

  @Column({ type: 'enum', enum: RevisionAction, default: RevisionAction.Save })
  action: RevisionAction;

  // The live item that changes. Empty for a new one.
  abstract targetId: string | null;
}
