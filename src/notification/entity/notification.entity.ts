import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  Unique,
} from 'typeorm';
import { AppEventName } from '../../common/event/appEvent.js';
import { User } from '../../user/entity/user.entity.js';

export enum EmailStatus {
  None = 'none',
  Pending = 'pending',
  Sent = 'sent',
  Failed = 'failed',
}

@Entity('notifications')
@Index(['userId', 'createdAt'])
@Index(['createdAt'], { where: `"emailStatus" = 'pending'` })
// Stops a reminder from being sent twice. Other notifications have no key, and
// empty keys never clash.
@Unique(['userId', 'reminderKey'])
export class Notification {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid' })
  userId: string;

  @ManyToOne(() => User)
  @JoinColumn({ name: 'userId' })
  user: User;

  @Column({ type: 'varchar', length: 60 })
  event: AppEventName;

  @Column({ type: 'varchar', length: 200 })
  title: string;

  @Column({ type: 'text' })
  body: string;

  // Path on the website
  @Column({ type: 'varchar', length: 200 })
  link: string;

  @Column({ type: 'timestamptz', nullable: true })
  readAt: Date | null;

  @Column({ type: 'enum', enum: EmailStatus, default: EmailStatus.None })
  emailStatus: EmailStatus;

  @Column({ type: 'int', default: 0 })
  emailAttempts: number;

  @Column({ type: 'varchar', length: 200, nullable: true })
  reminderKey: string | null;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;
}
