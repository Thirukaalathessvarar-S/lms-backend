import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { MailModule } from '@nestjs/mail';
import { TypeOrmModule } from '@nestjs/typeorm';
import { createMailOptions } from './createMailOptions.js';
import { EmailService } from './email.service.js';
import { Notification } from './entity/notification.entity.js';
import { NotificationController } from './notification.controller.js';
import { NotificationListener } from './notification.listener.js';
import { NotificationService } from './notification.service.js';

@Module({
  imports: [
    TypeOrmModule.forFeature([Notification]),
    MailModule.forRootAsync({
      inject: [ConfigService],
      useFactory: createMailOptions,
    }),
  ],
  controllers: [NotificationController],
  providers: [NotificationService, EmailService, NotificationListener],
  exports: [EmailService],
})
export class NotificationModule {}
