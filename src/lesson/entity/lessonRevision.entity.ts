import { Column, Entity, JoinColumn, ManyToOne } from 'typeorm';
import { RevisionItem } from '../../course/entity/revisionItem.js';
import { Lesson } from './lesson.entity.js';

export type LessonContent = Pick<
  Lesson,
  'title' | 'order' | 'videoUrl' | 'durationSeconds' | 'notes' | 'isFreePreview'
>;

@Entity('lesson_revisions')
export class LessonRevision extends RevisionItem<LessonContent> {
  @Column({ type: 'uuid', nullable: true, name: 'lessonId' })
  targetId: string | null;

  @ManyToOne(() => Lesson, { nullable: true })
  @JoinColumn({ name: 'lessonId' })
  lesson: Lesson | null;
}
