import { Injectable } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { type AppEvent, AppEventName } from '../common/event/appEvent.js';
import {
  type Reminder,
  ReminderQueryService,
} from './reminderQuery.service.js';

// Every reminder has a key with its time in it. The notification table keeps
// one per key, so running a job again does not send it twice.
@Injectable()
export class ReminderService {
  constructor(
    private readonly eventEmitter: EventEmitter2,
    private readonly reminderQueryService: ReminderQueryService,
  ) {}

  async remindOfOpeningExams(): Promise<void> {
    const reminders = await this.reminderQueryService.findExamsOpeningSoon();
    await this.send(AppEventName.ExamOpeningSoon, 'exams', reminders);
  }

  async remindOfLiveClasses(): Promise<void> {
    const reminders =
      await this.reminderQueryService.findLiveClassesStartingSoon();
    await this.send(AppEventName.LiveClassStartingSoon, 'lessons', reminders);
  }

  async remindOfDueAssignments(): Promise<void> {
    const reminders = await this.reminderQueryService.findAssignmentsDueSoon();
    await this.send(AppEventName.AssignmentDueSoon, 'assignments', reminders);
  }

  async remindOfClosingExams(): Promise<void> {
    const reminders = await this.reminderQueryService.findExamsClosingSoon();
    await this.send(AppEventName.ExamClosingSoon, 'exams', reminders);
  }

  async remindInactiveStudents(): Promise<void> {
    const reminders = await this.reminderQueryService.findInactiveStudents();
    await this.send(AppEventName.StudentInactive, 'courses', reminders);
  }

  private async send(
    name: AppEventName,
    page: string,
    reminders: Reminder[],
  ): Promise<void> {
    for (const { itemId, title, time, userIds } of reminders) {
      const event: AppEvent = {
        name,
        recipients: { userIds },
        details: { itemTitle: title, courseTitle: title, time },
        link: `/${page}/${itemId}`,
        reminderKey: `${name}:${itemId}:${time.toISOString()}`,
      };
      await this.eventEmitter.emitAsync(name, event);
    }
  }
}
