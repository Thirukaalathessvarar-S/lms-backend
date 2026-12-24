import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { type EntityManager, In } from 'typeorm';
import type { LoggedInUser } from '../common/decorators/currentUser.decorator.js';
import { AppEventName } from '../common/event/appEvent.js';
import {
  type Transaction,
  TransactionService,
} from '../common/transaction/transaction.service.js';
import { CompletionService } from '../completion/completion.service.js';
import { PublishResultDto } from './dto/publishResult.dto.js';
import type { Exam } from './entity/exam.entity.js';
import { ExamAnswer } from './entity/examAnswer.entity.js';
import { ExamAttempt, ExamAttemptStatus } from './entity/examAttempt.entity.js';
import { ExamService } from './exam.service.js';
import { findPublishProblem } from './utils/findPublishProblem.js';

const UNPUBLISHED_STATUSES = [
  ExamAttemptStatus.Submitted,
  ExamAttemptStatus.Graded,
];

@Injectable()
export class ExamPublishService {
  constructor(
    private readonly transactionService: TransactionService,
    private readonly examService: ExamService,
    private readonly completionService: CompletionService,
  ) {}

  async publishAttempt(attemptId: string, user: LoggedInUser): Promise<void> {
    await this.transactionService.run(async (transaction) => {
      const { manager } = transaction;
      const attempt = await manager.findOne(ExamAttempt, {
        where: { id: attemptId },
        lock: { mode: 'pessimistic_write' },
      });
      if (!attempt) {
        throw new NotFoundException('Attempt not found');
      }
      const exam = await this.examService.findStaffExamOrFail(
        attempt.examId,
        user,
        manager,
      );
      if (!UNPUBLISHED_STATUSES.includes(attempt.status)) {
        throw new ConflictException('This attempt has no result to publish');
      }

      const answers = await this.findAnswers([attempt], manager);
      const problem = findPublishProblem(answers);
      if (problem) {
        throw new ConflictException(problem);
      }

      await this.publish(exam, [attempt], { user, transaction });
    });
  }

  // Publishes every result that is ready and leaves the others waiting
  async publishReadyAttempts(
    examId: string,
    user: LoggedInUser,
  ): Promise<PublishResultDto> {
    return this.transactionService.run(async (transaction) => {
      const { manager } = transaction;
      const exam = await this.examService.findStaffExamOrFail(
        examId,
        user,
        manager,
      );
      const attempts = await manager.find(ExamAttempt, {
        where: { examId, status: In(UNPUBLISHED_STATUSES) },
        order: { id: 'ASC' },
        lock: { mode: 'pessimistic_write' },
      });
      const answers = await this.findAnswers(attempts, manager);
      const readyAttempts = attempts.filter((attempt) => {
        const ownAnswers = answers.filter(
          (answer) => answer.attemptId === attempt.id,
        );

        return findPublishProblem(ownAnswers) === null;
      });
      await this.publish(exam, readyAttempts, { user, transaction });

      return {
        publishedCount: readyAttempts.length,
        waitingCount: attempts.length - readyAttempts.length,
      };
    });
  }

  private findAnswers(
    attempts: ExamAttempt[],
    manager: EntityManager,
  ): Promise<ExamAnswer[]> {
    return manager.find(ExamAnswer, {
      where: { attemptId: In(attempts.map((attempt) => attempt.id)) },
      relations: { question: true },
      withDeleted: true,
    });
  }

  private async publish(
    exam: Exam,
    attempts: ExamAttempt[],
    context: { user: LoggedInUser; transaction: Transaction },
  ): Promise<void> {
    if (attempts.length === 0) {
      return;
    }

    const { user, transaction } = context;
    const { manager, addEvent } = transaction;
    await manager.update(
      ExamAttempt,
      { id: In(attempts.map((attempt) => attempt.id)) },
      {
        status: ExamAttemptStatus.Published,
        publishedById: user.id,
        publishedAt: new Date(),
      },
    );
    const studentIds = attempts.map((attempt) => attempt.studentId);
    addEvent({
      name: AppEventName.ResultPublished,
      recipients: { userIds: studentIds },
      details: { itemTitle: exam.title },
      link: `/exams/${exam.id}`,
    });
    await this.completionService.updateStudents(
      exam.courseId,
      studentIds,
      transaction,
    );
  }
}
