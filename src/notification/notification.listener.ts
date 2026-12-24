import { Injectable, Logger } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import type { AppEvent } from '../common/event/appEvent.js';
import { EmailService } from './email.service.js';
import { NotificationService } from './notification.service.js';

@Injectable()
export class NotificationListener {
  private readonly logger = new Logger(NotificationListener.name);

  constructor(
    private readonly notificationService: NotificationService,
    private readonly emailService: EmailService,
  ) {}

  // The change that caused the event is already saved, so a problem here must
  // not fail the request
  @OnEvent('**')
  async notifyUsers(event: AppEvent): Promise<void> {
    try {
      const notificationIds =
        await this.notificationService.createForEvent(event);
      await this.emailService.sendEmails(notificationIds);
    } catch (error) {
      this.logger.error(`Could not notify about ${event.name}`, error);
    }
  }
}
