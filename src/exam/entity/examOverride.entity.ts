import {
  Column,
  CreateDateColumn,
  DeleteDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { User } from '../../user/entity/user.entity.js';
import { Exam } from './exam.entity.js';

@Entity('exam_overrides')
@Index(['examId', 'studentId'])
export class ExamOverride {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid' })
  examId: string;

  @ManyToOne(() => Exam)
  @JoinColumn({ name: 'examId' })
  exam: Exam;

  @Column({ type: 'uuid' })
  studentId: string;

  @ManyToOne(() => User)
  @JoinColumn({ name: 'studentId' })
  student: User;

  @Column({ type: 'int', default: 0 })
  extraSeconds: number;

  @Column({ type: 'timestamptz', nullable: true })
  extendedUntil: Date | null;

  @Column({ type: 'int', default: 0 })
  extraAttempts: number;

  @Column({ type: 'text' })
  reason: string;

  @Column({ type: 'uuid' })
  createdById: string;

  @ManyToOne(() => User)
  @JoinColumn({ name: 'createdById' })
  createdBy: User;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;

  // A removed override no longer counts, but every permission stays on record
  @DeleteDateColumn({ type: 'timestamptz' })
  removedAt: Date | null;
}
