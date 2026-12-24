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

export enum ExamMode {
  SelfPaced = 'self_paced',
  Batch = 'batch',
}

@Entity('exams')
@Check('"passPercent" BETWEEN 1 AND 100')
export class Exam {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Index()
  @Column({ type: 'uuid' })
  courseId: string;

  @ManyToOne(() => Course)
  @JoinColumn({ name: 'courseId' })
  course: Course;

  @Column({ type: 'varchar', length: 120 })
  title: string;

  @Column({ type: 'text' })
  instructions: string;

  @Column({ type: 'boolean', default: false })
  isPublished: boolean;

  @Column({ type: 'boolean', default: false })
  isMandatory: boolean;

  @Column({ type: 'enum', enum: ExamMode, default: ExamMode.SelfPaced })
  mode: ExamMode;

  // How long a self-paced exam stays open after it unlocks
  @Column({ type: 'int', nullable: true })
  windowDays: number | null;

  @Column({ type: 'int' })
  timeLimitSeconds: number;

  // How many questions to pick from the pool
  @Column({ type: 'int' })
  questionCount: number;

  @Column({ type: 'int' })
  passPercent: number;

  @Column({ type: 'int' })
  maxAttempts: number;

  @Column({ type: 'int', default: 0 })
  retryWaitHours: number;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ type: 'timestamptz' })
  updatedAt: Date;

  @DeleteDateColumn({ type: 'timestamptz' })
  deletedAt: Date | null;
}
