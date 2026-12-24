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
import { Lesson } from '../../lesson/entity/lesson.entity.js';
import type { FileType } from '../../storage/storedFile.js';

@Entity('assignments')
@Check('"passMarks" <= "maxMarks"')
@Check('"cutOffAt" IS NULL OR "cutOffAt" >= "dueAt"')
export class Assignment {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Index()
  @Column({ type: 'uuid' })
  courseId: string;

  @ManyToOne(() => Course)
  @JoinColumn({ name: 'courseId' })
  course: Course;

  // The lesson it belongs to
  @Column({ type: 'uuid', nullable: true })
  lessonId: string | null;

  @ManyToOne(() => Lesson, { nullable: true })
  @JoinColumn({ name: 'lessonId' })
  lesson: Lesson | null;

  // The lesson that has to be completed first
  @Column({ type: 'uuid', nullable: true })
  unlockLessonId: string | null;

  @ManyToOne(() => Lesson, { nullable: true })
  @JoinColumn({ name: 'unlockLessonId' })
  unlockLesson: Lesson | null;

  @Column({ type: 'varchar', length: 120 })
  title: string;

  @Column({ type: 'text' })
  instructions: string;

  @Column({ type: 'timestamptz' })
  dueAt: Date;

  @Column({ type: 'timestamptz', nullable: true })
  cutOffAt: Date | null;

  @Column({ type: 'boolean', default: false })
  isPublished: boolean;

  @Column({ type: 'boolean', default: false })
  isRequired: boolean;

  @Column({ type: 'int' })
  maxMarks: number;

  @Column({ type: 'int' })
  passMarks: number;

  @Column({ type: 'boolean', default: true })
  allowsText: boolean;

  @Column({ type: 'boolean', default: false })
  allowsFiles: boolean;

  @Column({ type: 'jsonb', default: [] })
  allowedFileTypes: FileType[];

  @Column({ type: 'int' })
  maxFileSizeBytes: number;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ type: 'timestamptz' })
  updatedAt: Date;

  @DeleteDateColumn({ type: 'timestamptz' })
  deletedAt: Date | null;
}
