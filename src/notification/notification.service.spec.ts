import { NotFoundException } from '@nestjs/common';
import type { Repository } from 'typeorm';
import { type AppEvent, AppEventName } from '../common/event/appEvent.js';
import { Enrollment } from '../enrollment/entity/enrollment.entity.js';
import { EmailStatus, Notification } from './entity/notification.entity.js';
import { NotificationService } from './notification.service.js';

function createService() {
  const query = {
    insert: vi.fn().mockReturnThis(),
    values: vi.fn().mockReturnThis(),
    orIgnore: vi.fn().mockReturnThis(),
    returning: vi.fn().mockReturnThis(),
    execute: vi.fn().mockResolvedValue({ raw: [{ id: 'notification-1' }] }),
  };
  const notificationRepository = {
    createQueryBuilder: () => query,
    findOneBy: vi.fn().mockResolvedValue(null),
    manager: {
      find: async (entity: unknown) =>
        entity === Enrollment
          ? [{ studentId: 'student-1' }, { studentId: 'student-2' }]
          : [{ id: 'admin-1' }],
    },
  };
  const notificationService = new NotificationService(
    notificationRepository as unknown as Repository<Notification>,
  );

  return { notificationService, query };
}

const event: AppEvent = {
  name: AppEventName.ResultPublished,
  recipients: { userIds: ['student-1'] },
  details: { itemTitle: 'Final exam' },
  link: '/exams/exam-1',
};

describe('NotificationService', () => {
  it('writes the text and asks for an email when the event has one', async () => {
    const { notificationService, query } = createService();

    await notificationService.createForEvent(event);

    expect(query.values).toHaveBeenCalledWith([
      expect.objectContaining({
        userId: 'student-1',
        body: 'You can see your result for Final exam.',
        emailStatus: EmailStatus.Pending,
      }),
    ]);
  });

  it('tells a person once who is reached in two ways', async () => {
    const { notificationService, query } = createService();
    const recipients = {
      userIds: ['student-1'],
      studentsOfCourseId: 'course-1',
      includesAdmins: true,
    };

    await notificationService.createForEvent({ ...event, recipients });

    const [notifications] = query.values.mock.calls[0];
    const userIds = notifications.map(
      (notification: Notification) => notification.userId,
    );
    expect(userIds).toEqual(['student-1', 'admin-1', 'student-2']);
  });

  it('does not show the notification of someone else', async () => {
    const { notificationService } = createService();

    await expect(
      notificationService.findNotification('notification-1', 'student-2'),
    ).rejects.toThrow(NotFoundException);
  });
});
