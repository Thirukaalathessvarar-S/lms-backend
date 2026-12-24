import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  Unique,
} from 'typeorm';
import { Course } from '../../course/entity/course.entity.js';
import { User } from '../../user/entity/user.entity.js';

export enum EnrollmentStatus {
  Active = 'active',
  Completed = 'completed',
  Expired = 'expired',
  Cancelled = 'cancelled',
}

export enum EnrollmentType {
  Free = 'free',
  Paid = 'paid',
}

@Entity('enrollments')
@Unique(['studentId', 'courseId'])
export class Enrollment {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid' })
  studentId: string;

  @ManyToOne(() => User)
  @JoinColumn({ name: 'studentId' })
  student: User;

  @Column({ type: 'uuid' })
  courseId: string;

  @ManyToOne(() => Course)
  @JoinColumn({ name: 'courseId' })
  course: Course;

  @Column({
    type: 'enum',
    enum: EnrollmentStatus,
    default: EnrollmentStatus.Active,
  })
  status: EnrollmentStatus;

  @Column({ type: 'enum', enum: EnrollmentType })
  type: EnrollmentType;

  @Column({ type: 'int', default: 0 })
  progressPercent: number;

  @CreateDateColumn({ type: 'timestamptz' })
  enrolledAt: Date;

  @Column({ type: 'timestamptz', nullable: true })
  expiresAt: Date | null;

  @Column({ type: 'timestamptz', nullable: true })
  lastAccessedAt: Date | null;

  @Column({ type: 'timestamptz', nullable: true })
  completedAt: Date | null;

  // Kept here while a penalty takes the completion away, so it can be given
  // back when the penalty is gone
  @Column({ type: 'timestamptz', nullable: true })
  heldCompletedAt: Date | null;
}
