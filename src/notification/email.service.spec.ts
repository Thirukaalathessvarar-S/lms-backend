import { Logger } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import type { Mailer } from '@nestjs/mail';
import type { Repository } from 'typeorm';
import { EmailService } from './email.service.js';
import { EmailStatus, Notification } from './entity/notification.entity.js';

function createServiceWith(emailAttempts: number, isClaimed = true) {
  const notification = {
    id: 'notification-1',
    title: 'Your result is ready',
    body: 'You can see your result.',
    link: '/exams/exam-1',
    emailAttempts,
    user: { email: 'student@example.com' },
  };
  const notificationRepository = {
    find: vi.fn().mockResolvedValue([notification]),
    update: vi.fn().mockResolvedValue({ affected: isClaimed ? 1 : 0 }),
  };
  const mailer = { send: vi.fn() };
  const emailService = new EmailService(
    notificationRepository as unknown as Repository<Notification>,
    mailer as unknown as Mailer,
    { get: () => 'https://lms.example.com' } as unknown as ConfigService,
  );

  return { emailService, notificationRepository, mailer };
}

describe('EmailService', () => {
  beforeEach(() => {
    vi.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
  });

  it('sends the notification with a link to the website', async () => {
    const { emailService, notificationRepository, mailer } =
      createServiceWith(0);

    await emailService.sendEmails(['notification-1']);

    const [email] = mailer.send.mock.calls[0];
    expect(email.to).toBe('student@example.com');
    expect(email.html).toContain('https://lms.example.com/exams/exam-1');
    expect(notificationRepository.update).toHaveBeenLastCalledWith(
      'notification-1',
      { emailStatus: EmailStatus.Sent },
    );
  });

  it('leaves a failed email for the next try', async () => {
    const { emailService, notificationRepository, mailer } =
      createServiceWith(0);
    mailer.send.mockRejectedValue(new Error('No connection'));

    await emailService.sendEmails(['notification-1']);

    expect(notificationRepository.update).toHaveBeenCalledOnce();
  });

  it('gives up after the fifth try', async () => {
    const { emailService, notificationRepository, mailer } =
      createServiceWith(4);
    mailer.send.mockRejectedValue(new Error('No connection'));

    await emailService.sendEmails(['notification-1']);

    expect(notificationRepository.update).toHaveBeenLastCalledWith(
      'notification-1',
      { emailStatus: EmailStatus.Failed },
    );
  });

  it('does not send an email that another run is already sending', async () => {
    const { emailService, mailer } = createServiceWith(0, false);

    await emailService.sendEmails(['notification-1']);

    expect(mailer.send).not.toHaveBeenCalled();
  });
});
