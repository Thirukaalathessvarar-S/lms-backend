import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, IsNull, Repository } from 'typeorm';
import { BatchStudent } from '../batch/entity/batchStudent.entity.js';
import { Role } from '../common/constants/role.js';
import { PageQueryDto } from '../common/dto/pageQuery.dto.js';
import type { AppEvent, EventRecipients } from '../common/event/appEvent.js';
import { PagedResult } from '../common/utils/pagedResult.js';
import {
  Enrollment,
  EnrollmentStatus,
} from '../enrollment/entity/enrollment.entity.js';
import { User, UserStatus } from '../user/entity/user.entity.js';
import { NotificationResponseDto } from './dto/notificationResponse.dto.js';
import { UnreadCountDto } from './dto/unreadCount.dto.js';
import { EmailStatus, Notification } from './entity/notification.entity.js';
import { NOTIFICATION_TEXTS } from './notificationTexts.js';

const MAX_LINK_LENGTH = 200;

@Injectable()
export class NotificationService {
  constructor(
    @InjectRepository(Notification)
    private readonly notificationRepository: Repository<Notification>,
  ) {}

  // Returns the ids of the new notifications
  async createForEvent(event: AppEvent): Promise<string[]> {
    const userIds = await this.findUserIds(event.recipients);
    if (userIds.length === 0) {
      return [];
    }

    const text = NOTIFICATION_TEXTS[event.name];
    const notifications = userIds.map((userId) => ({
      userId,
      event: event.name,
      title: text.title,
      body: text.createBody(event.details),
      link: event.link.slice(0, MAX_LINK_LENGTH),
      emailStatus: text.hasEmail ? EmailStatus.Pending : EmailStatus.None,
      reminderKey: event.reminderKey ?? null,
    }));
    // A reminder that the user already has is skipped
    const inserted = await this.notificationRepository
      .createQueryBuilder()
      .insert()
      .values(notifications)
      .orIgnore()
      .returning('id')
      .execute();
    const rows: { id: string }[] = inserted.raw;

    return rows.map((row) => row.id);
  }

  async findMyNotifications(
    userId: string,
    pageQuery: PageQueryDto,
  ): Promise<PagedResult<NotificationResponseDto>> {
    const [notifications, total] =
      await this.notificationRepository.findAndCount({
        where: { userId },
        order: { createdAt: 'DESC', id: 'ASC' },
        skip: pageQuery.skip,
        take: pageQuery.limit,
      });
    const notificationResponses = notifications.map((notification) =>
      NotificationResponseDto.fromEntity(notification),
    );

    return new PagedResult(notificationResponses, total, pageQuery.skip);
  }

  async countUnread(userId: string): Promise<UnreadCountDto> {
    const unreadCount = await this.notificationRepository.countBy({
      userId,
      readAt: IsNull(),
    });

    return { unreadCount };
  }

  async findNotification(
    notificationId: string,
    userId: string,
  ): Promise<NotificationResponseDto> {
    const notification = await this.findOwnOrFail(notificationId, userId);

    return NotificationResponseDto.fromEntity(notification);
  }

  async markRead(
    notificationId: string,
    userId: string,
  ): Promise<NotificationResponseDto> {
    const notification = await this.findOwnOrFail(notificationId, userId);

    // The first time it was read is the one that counts
    notification.readAt = notification.readAt ?? new Date();
    await this.notificationRepository.update(notification.id, {
      readAt: notification.readAt,
    });

    return NotificationResponseDto.fromEntity(notification);
  }

  async markAllRead(userId: string): Promise<void> {
    await this.notificationRepository.update(
      { userId, readAt: IsNull() },
      { readAt: new Date() },
    );
  }

  private async findOwnOrFail(
    notificationId: string,
    userId: string,
  ): Promise<Notification> {
    const notification = await this.notificationRepository.findOneBy({
      id: notificationId,
      userId,
    });
    if (!notification) {
      throw new NotFoundException('Notification not found');
    }

    return notification;
  }

  // Someone can be reached in more than one way, but is told only once
  private async findUserIds(recipients: EventRecipients): Promise<string[]> {
    const { studentsOfCourseId, studentsOfBatchId } = recipients;
    const userIds = new Set(recipients.userIds);
    if (recipients.includesAdmins) {
      const adminIds = await this.findAdminIds();
      adminIds.forEach((adminId) => userIds.add(adminId));
    }
    if (studentsOfCourseId) {
      const studentIds = await this.findCourseStudentIds(studentsOfCourseId);
      studentIds.forEach((studentId) => userIds.add(studentId));
    }
    if (studentsOfBatchId) {
      const studentIds = await this.findBatchStudentIds(studentsOfBatchId);
      studentIds.forEach((studentId) => userIds.add(studentId));
    }

    return [...userIds];
  }

  private async findAdminIds(): Promise<string[]> {
    const admins = await this.notificationRepository.manager.find(User, {
      select: { id: true },
      where: {
        role: In([Role.Admin, Role.SuperAdmin]),
        status: UserStatus.Active,
      },
    });

    return admins.map((admin) => admin.id);
  }

  private async findCourseStudentIds(courseId: string): Promise<string[]> {
    const enrollments = await this.notificationRepository.manager.find(
      Enrollment,
      {
        select: { id: true, studentId: true },
        where: {
          courseId,
          status: In([EnrollmentStatus.Active, EnrollmentStatus.Completed]),
        },
      },
    );

    return enrollments.map((enrollment) => enrollment.studentId);
  }

  private async findBatchStudentIds(batchId: string): Promise<string[]> {
    const batchStudents = await this.notificationRepository.manager.findBy(
      BatchStudent,
      {
        batchId,
      },
    );

    return batchStudents.map((batchStudent) => batchStudent.studentId);
  }
}
