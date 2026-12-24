import { Module } from '@nestjs/common';
import { ScheduleModule } from '@nestjs/schedule';
import { CompletionModule } from '../completion/completion.module.js';
import { ExamModule } from '../exam/exam.module.js';
import { NotificationModule } from '../notification/notification.module.js';
import { JobService } from './job.service.js';
import { ReminderService } from './reminder.service.js';
import { ReminderQueryService } from './reminderQuery.service.js';

@Module({
  imports: [
    ScheduleModule.forRoot(),
    CompletionModule,
    ExamModule,
    NotificationModule,
  ],
  providers: [JobService, ReminderService, ReminderQueryService],
})
export class JobModule {}
