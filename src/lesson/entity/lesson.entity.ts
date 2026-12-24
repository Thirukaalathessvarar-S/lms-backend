import {
  Check,
  Column,
  CreateDateColumn,
  DeleteDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { Course } from '../../course/entity/course.entity.js';

export enum LessonType {
  Video = 'video',
  Live = 'live',
}

@Entity('lessons')
// Skips deleted lessons, so their place in the course can be used again
@Index(['courseId', 'order'], { unique: true, where: '"deletedAt" IS NULL' })
@Check('"durationSeconds" > 0')
@Check(
  `("type" = 'video' AND "videoUrl" IS NOT NULL AND "durationSeconds" IS NOT NULL)
  OR ("type" = 'live' AND "meetingUrl" IS NOT NULL AND "startsAt" IS NOT NULL AND "durationMinutes" IS NOT NULL)`,
)
export class Lesson {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid' })
  courseId: string;

  @ManyToOne(() => Course)
  @JoinColumn({ name: 'courseId' })
  course: Course;

  @Column({ type: 'varchar', length: 120 })
  title: string;

  @Column({ type: 'int' })
  order: number;

  @Column({ type: 'enum', enum: LessonType, default: LessonType.Video })
  type: LessonType;

  @Column({ type: 'varchar', nullable: true })
  videoUrl: string | null;

  @Column({ type: 'int', nullable: true })
  durationSeconds: number | null;

  @Column({ type: 'text', nullable: true })
  notes: string | null;

  @Column({ type: 'boolean', default: false })
  isFreePreview: boolean;

  @Column({ type: 'varchar', nullable: true })
  meetingUrl: string | null;

  @Column({ type: 'timestamptz', nullable: true })
  startsAt: Date | null;

  @Column({ type: 'int', nullable: true })
  durationMinutes: number | null;

  @Column({ type: 'varchar', nullable: true })
  recordingUrl: string | null;

  @Column({ type: 'timestamptz', nullable: true })
  cancelledAt: Date | null;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ type: 'timestamptz' })
  updatedAt: Date;

  @DeleteDateColumn({ type: 'timestamptz' })
  deletedAt: Date | null;
}
