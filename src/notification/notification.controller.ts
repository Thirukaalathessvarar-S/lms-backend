import { Controller, Get, Param, Patch, Query } from '@nestjs/common';
import {
  CurrentUser,
  type LoggedInUser,
} from '../common/decorators/currentUser.decorator.js';
import { ResponseMessage } from '../common/decorators/responseMessage.decorator.js';
import { PageQueryDto, pageQuerySchema } from '../common/dto/pageQuery.dto.js';
import { idSchema } from '../common/schema/idSchema.js';
import type { PagedResult } from '../common/utils/pagedResult.js';
import { NotificationResponseDto } from './dto/notificationResponse.dto.js';
import { UnreadCountDto } from './dto/unreadCount.dto.js';
import { NotificationService } from './notification.service.js';

@Controller('notifications')
export class NotificationController {
  constructor(private readonly notificationService: NotificationService) {}

  @Get()
  findMyNotifications(
    @Query({ schema: pageQuerySchema }) pageQuery: PageQueryDto,
    @CurrentUser() user: LoggedInUser,
  ): Promise<PagedResult<NotificationResponseDto>> {
    return this.notificationService.findMyNotifications(user.id, pageQuery);
  }

  @Get('unread-count')
  countUnread(@CurrentUser() user: LoggedInUser): Promise<UnreadCountDto> {
    return this.notificationService.countUnread(user.id);
  }

  @ResponseMessage('all notifications read')
  @Patch('read-all')
  markAllRead(@CurrentUser() user: LoggedInUser): Promise<void> {
    return this.notificationService.markAllRead(user.id);
  }

  @Get(':notificationId')
  findNotification(
    @Param('notificationId', { schema: idSchema }) notificationId: string,
    @CurrentUser() user: LoggedInUser,
  ): Promise<NotificationResponseDto> {
    return this.notificationService.findNotification(notificationId, user.id);
  }

  @ResponseMessage('notification read')
  @Patch(':notificationId/read')
  markRead(
    @Param('notificationId', { schema: idSchema }) notificationId: string,
    @CurrentUser() user: LoggedInUser,
  ): Promise<NotificationResponseDto> {
    return this.notificationService.markRead(notificationId, user.id);
  }
}
