import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Mailer } from '@nestjs/mail';
import { InjectRepository } from '@nestjs/typeorm';
import { render } from '@react-email/components';
import {
  type FindOptionsWhere,
  In,
  LessThan,
  MoreThanOrEqual,
  Repository,
} from 'typeorm';
import { EmailStatus, Notification } from './entity/notification.entity.js';
import { NotificationEmail } from './notificationEmail.js';

const MAX_EMAIL_ATTEMPTS = 5;
const MAX_EMAILS_PER_RETRY = 200;
// Newer ones may still be on their way for the first time
const RETRY_AFTER_MINUTES = 5;
const DEFAULT_WEBSITE_URL = 'http://localhost:5173';

@Injectable()
export class EmailService {
  private readonly logger = new Logger(EmailService.name);

  constructor(
    @InjectRepository(Notification)
    private readonly notificationRepository: Repository<Notification>,
    private readonly mailer: Mailer,
    private readonly configService: ConfigService,
  ) {}

  async sendEmails(notificationIds: string[]): Promise<void> {
    await this.sendPending({ id: In(notificationIds) });
  }

  async retryPendingEmails(): Promise<void> {
    // The app may have stopped during the last attempt
    const retryBefore = new Date(Date.now() - RETRY_AFTER_MINUTES * 60 * 1000);
    await this.notificationRepository.update(
      {
        emailStatus: EmailStatus.Pending,
        emailAttempts: MoreThanOrEqual(MAX_EMAIL_ATTEMPTS),
        createdAt: LessThan(retryBefore),
      },
      { emailStatus: EmailStatus.Failed },
    );
    await this.sendPending({ createdAt: LessThan(retryBefore) });
  }

  private async sendPending(
    where: FindOptionsWhere<Notification>,
  ): Promise<void> {
    const notifications = await this.notificationRepository.find({
      where: {
        ...where,
        emailStatus: EmailStatus.Pending,
        emailAttempts: LessThan(MAX_EMAIL_ATTEMPTS),
      },
      relations: { user: true },
      order: { createdAt: 'ASC' },
      take: MAX_EMAILS_PER_RETRY,
    });

    // One after the other: mail servers refuse many connections at once
    for (const notification of notifications) {
      await this.sendOnce(notification);
    }
  }

  private async sendOnce(notification: Notification): Promise<void> {
    const attempt = notification.emailAttempts + 1;
    // Counting first makes sure that only one sender takes this attempt
    const claimed = await this.notificationRepository.update(
      {
        id: notification.id,
        emailStatus: EmailStatus.Pending,
        emailAttempts: notification.emailAttempts,
      },
      { emailAttempts: attempt },
    );
    if (!claimed.affected) {
      return;
    }

    try {
      await this.send(notification);
      await this.saveStatus(notification.id, EmailStatus.Sent);
    } catch (error) {
      const reason = error instanceof Error ? error.message : String(error);
      this.logger.warn(
        `Email for notification ${notification.id} failed (attempt ${attempt}): ${reason}`,
      );
      if (attempt >= MAX_EMAIL_ATTEMPTS) {
        await this.saveStatus(notification.id, EmailStatus.Failed);
      }
    }
  }

  private async send(notification: Notification): Promise<void> {
    const websiteUrl =
      this.configService.get<string>('WEBSITE_URL') ?? DEFAULT_WEBSITE_URL;
    const email = NotificationEmail({
      title: notification.title,
      body: notification.body,
      url: new URL(notification.link, websiteUrl).toString(),
    });
    const html = await render(email);
    const text = await render(email, { plainText: true });

    await this.mailer.send({
      to: notification.user.email,
      subject: notification.title,
      html,
      text,
    });
  }

  private async saveStatus(
    notificationId: string,
    emailStatus: EmailStatus,
  ): Promise<void> {
    await this.notificationRepository.update(notificationId, { emailStatus });
  }
}
