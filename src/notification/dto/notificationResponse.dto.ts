import { AppEventName } from '../../common/event/appEvent.js';
import { Notification } from '../entity/notification.entity.js';

export class NotificationResponseDto {
  id: string;
  event: AppEventName;
  title: string;
  body: string;
  link: string;
  readAt: Date | null;
  createdAt: Date;

  static fromEntity(notification: Notification): NotificationResponseDto {
    return {
      id: notification.id,
      event: notification.event,
      title: notification.title,
      body: notification.body,
      link: notification.link,
      readAt: notification.readAt,
      createdAt: notification.createdAt,
    };
  }
}
