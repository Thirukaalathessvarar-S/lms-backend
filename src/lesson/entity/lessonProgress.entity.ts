import {
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  Unique,
} from 'typeorm';
import { User } from '../../user/entity/user.entity.js';
import type { WatchedRange } from '../utils/addWatchedRange.js';
import { Lesson } from './lesson.entity.js';

@Entity('lesson_progress')
@Unique(['studentId', 'lessonId'])
export class LessonProgress {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid' })
  studentId: string;

  @ManyToOne(() => User)
  @JoinColumn({ name: 'studentId' })
  student: User;

  @Column({ type: 'uuid' })
  lessonId: string;

  @ManyToOne(() => Lesson)
  @JoinColumn({ name: 'lessonId' })
  lesson: Lesson;

  @Column({ type: 'int', default: 0 })
  lastPositionSeconds: number;

  @Column({ type: 'int', default: 0 })
  watchedSeconds: number;

  // The parts already watched. Without them a replay could not be told apart
  // from a new part, and would be counted twice.
  @Column({ type: 'jsonb', default: [] })
  watchedRanges: WatchedRange[];

  // The video was watched, or the live class has ended. Required quizzes can
  // still be open.
  @Column({ type: 'timestamptz', nullable: true })
  videoFinishedAt: Date | null;

  @Column({ type: 'timestamptz', nullable: true })
  completedAt: Date | null;

  // Kept here while a penalty takes the completion away, so it can be given
  // back when the penalty is gone
  @Column({ type: 'timestamptz', nullable: true })
  heldCompletedAt: Date | null;

  // Set by the service and not by TypeORM: the watch time limit is measured
  // from this moment, so it has to come from the same clock
  @Column({ type: 'timestamptz' })
  updatedAt: Date;
}
