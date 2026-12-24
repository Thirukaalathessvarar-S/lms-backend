import {
  Check,
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { nullableNumericTransformer } from '../../common/utils/nullableNumericTransformer.js';
import { User } from '../../user/entity/user.entity.js';
import { Course, CourseLevel } from './course.entity.js';

export enum RevisionStatus {
  Draft = 'draft',
  Pending = 'pending',
  Rejected = 'rejected',
  ChangesRequested = 'changes_requested',
  Approved = 'approved',
}

// The changed fields of a live course, waiting for approval. An empty field
// means the teacher did not change it.
@Entity('course_revisions')
@Index(['courseId'], { unique: true, where: `"status" <> 'approved'` })
@Check('"price" >= 0')
export class CourseRevision {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid' })
  courseId: string;

  @ManyToOne(() => Course)
  @JoinColumn({ name: 'courseId' })
  course: Course;

  @Column({ type: 'varchar', length: 120, nullable: true })
  title: string | null;

  @Column({ type: 'text', nullable: true })
  description: string | null;

  @Column({ type: 'varchar', nullable: true })
  thumbnailUrl: string | null;

  @Column({ type: 'varchar', length: 50, nullable: true })
  category: string | null;

  @Column({ type: 'enum', enum: CourseLevel, nullable: true })
  level: CourseLevel | null;

  @Column({
    type: 'decimal',
    precision: 10,
    scale: 2,
    nullable: true,
    transformer: nullableNumericTransformer,
  })
  price: number | null;

  @Column({ type: 'enum', enum: RevisionStatus, default: RevisionStatus.Draft })
  status: RevisionStatus;

  @Column({ type: 'text', nullable: true })
  reviewNote: string | null;

  @Column({ type: 'uuid', nullable: true })
  reviewedById: string | null;

  @ManyToOne(() => User, { nullable: true })
  @JoinColumn({ name: 'reviewedById' })
  reviewedBy: User | null;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ type: 'timestamptz' })
  updatedAt: Date;
}
