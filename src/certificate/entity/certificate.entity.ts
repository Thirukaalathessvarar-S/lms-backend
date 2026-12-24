import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  OneToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { Course } from '../../course/entity/course.entity.js';
import { Enrollment } from '../../enrollment/entity/enrollment.entity.js';
import { User } from '../../user/entity/user.entity.js';

@Entity('certificates')
export class Certificate {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'varchar', length: 64, unique: true })
  certificateCode: string;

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

  @Column({ type: 'uuid' })
  enrollmentId: string;

  @OneToOne(() => Enrollment)
  @JoinColumn({ name: 'enrollmentId' })
  enrollment: Enrollment;

  // The names are copies, so a later rename does not change the certificate
  @Column({ type: 'varchar', length: 101 })
  studentName: string;

  @Column({ type: 'varchar', length: 120 })
  courseTitle: string;

  @Column({ type: 'varchar', length: 101 })
  teacherName: string;

  @CreateDateColumn({ type: 'timestamptz' })
  issuedAt: Date;

  @Column({ type: 'timestamptz', nullable: true })
  revokedAt: Date | null;

  @Column({ type: 'text', nullable: true })
  revokeReason: string | null;

  // Only these come back by themselves when the penalty is gone. A certificate
  // that an admin revoked by hand stays revoked.
  @Column({ type: 'boolean', default: false })
  revokedByPenalty: boolean;
}
