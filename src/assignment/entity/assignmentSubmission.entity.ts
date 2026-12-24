import {
  Column,
  CreateDateColumn,
  DeleteDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  Unique,
  UpdateDateColumn,
} from 'typeorm';
import type { StoredFile } from '../../storage/storedFile.js';
import { User } from '../../user/entity/user.entity.js';
import { Assignment } from './assignment.entity.js';

export enum SubmissionStatus {
  Draft = 'draft',
  Submitted = 'submitted',
  Graded = 'graded',
  Returned = 'returned',
}

@Entity('assignment_submissions')
@Unique(['assignmentId', 'studentId'])
export class AssignmentSubmission {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid' })
  assignmentId: string;

  @ManyToOne(() => Assignment)
  @JoinColumn({ name: 'assignmentId' })
  assignment: Assignment;

  @Column({ type: 'uuid' })
  studentId: string;

  @ManyToOne(() => User)
  @JoinColumn({ name: 'studentId' })
  student: User;

  @Column({ type: 'text', nullable: true })
  textAnswer: string | null;

  @Column({ type: 'jsonb', default: [] })
  files: StoredFile[];

  @Column({
    type: 'enum',
    enum: SubmissionStatus,
    default: SubmissionStatus.Draft,
  })
  status: SubmissionStatus;

  @Column({ type: 'timestamptz', nullable: true })
  submittedAt: Date | null;

  @Column({ type: 'boolean', default: false })
  isLate: boolean;

  @Column({ type: 'int', nullable: true })
  marks: number | null;

  @Column({ type: 'text', nullable: true })
  feedback: string | null;

  @Column({ type: 'uuid', nullable: true })
  gradedById: string | null;

  @ManyToOne(() => User, { nullable: true })
  @JoinColumn({ name: 'gradedById' })
  gradedBy: User | null;

  @Column({ type: 'timestamptz', nullable: true })
  gradedAt: Date | null;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ type: 'timestamptz' })
  updatedAt: Date;

  @DeleteDateColumn({ type: 'timestamptz' })
  deletedAt: Date | null;
}
