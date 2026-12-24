import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { UserTokenService } from '../auth/userToken.service.js';
import { TransactionService } from '../common/transaction/transaction.service.js';
import { CompletionService } from '../completion/completion.service.js';
import { ExamAttemptService } from '../exam/examAttempt.service.js';
import { EmailService } from '../notification/email.service.js';
import { ReminderService } from './reminder.service.js';
import { ReminderQueryService } from './reminderQuery.service.js';

// All jobs run at the same moments, and never more often than every 15 minutes,
// so the free Neon database can sleep in between
const EVERY_15_MINUTES = '*/15 * * * *';
const EVERY_DAY_AT_9 = '0 9 * * *';

@Injectable()
export class JobService {
  private readonly logger = new Logger(JobService.name);

  constructor(
    private readonly transactionService: TransactionService,
    private readonly completionService: CompletionService,
    private readonly examAttemptService: ExamAttemptService,
    private readonly emailService: EmailService,
    private readonly reminderService: ReminderService,
    private readonly reminderQueryService: ReminderQueryService,
    private readonly userTokenService: UserTokenService,
  ) {}

  @Cron(EVERY_15_MINUTES, { waitForCompletion: true })
  async runQuarterHourlyJobs(): Promise<void> {
    await this.runJob('submit exams', () =>
      this.examAttemptService.closeOverdueAttempts(),
    );
    await this.runJob('complete live classes', () =>
      this.completeEndedLiveClasses(),
    );
    await this.runJob('exams opening soon', () =>
      this.reminderService.remindOfOpeningExams(),
    );
    await this.runJob('live classes starting soon', () =>
      this.reminderService.remindOfLiveClasses(),
    );
    await this.runJob('retry emails', () =>
      this.emailService.retryPendingEmails(),
    );
  }

  @Cron(EVERY_DAY_AT_9, { timeZone: 'Asia/Kolkata', waitForCompletion: true })
  async runDailyJobs(): Promise<void> {
    await this.runJob('assignments due soon', () =>
      this.reminderService.remindOfDueAssignments(),
    );
    await this.runJob('exams closing soon', () =>
      this.reminderService.remindOfClosingExams(),
    );
    await this.runJob('inactive students', () =>
      this.reminderService.remindInactiveStudents(),
    );
    await this.runJob('delete expired tokens', () =>
      this.userTokenService.deleteExpiredTokens(),
    );
  }

  private async completeEndedLiveClasses(): Promise<void> {
    const courseIds = await this.reminderQueryService.findCourseIdsToUpdate();
    for (const courseId of courseIds) {
      await this.transactionService.run((transaction) =>
        this.completionService.updateAllStudents(courseId, transaction),
      );
    }
  }

  // A job that fails must not stop the ones after it
  private async runJob(name: string, job: () => Promise<void>): Promise<void> {
    try {
      await job();
    } catch (error) {
      this.logger.error(`The job "${name}" failed`, error);
    }
  }
}
