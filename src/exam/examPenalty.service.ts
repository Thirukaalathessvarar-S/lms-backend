import { ConflictException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { type EntityManager, Repository } from 'typeorm';
import type { LoggedInUser } from '../common/decorators/currentUser.decorator.js';
import { type AppEvent, AppEventName } from '../common/event/appEvent.js';
import {
  type Transaction,
  TransactionService,
} from '../common/transaction/transaction.service.js';
import { CompletionService } from '../completion/completion.service.js';
import { PenaltyDto } from '../question/dto/penalty.dto.js';
import { PenaltyLogResponseDto } from '../question/dto/penaltyLogResponse.dto.js';
import { PenaltySource } from '../question/entity/penaltyLog.entity.js';
import { PenaltyService } from '../question/penalty.service.js';
import { ExamReviewAnswerDto } from './dto/examReviewAnswer.dto.js';
import { Exam } from './entity/exam.entity.js';
import { ExamAnswer } from './entity/examAnswer.entity.js';
import { ExamAttempt, ExamAttemptStatus } from './entity/examAttempt.entity.js';
import { ExamService } from './exam.service.js';
import { ExamMarkingService } from './examMarking.service.js';
import { ExamReviewService } from './examReview.service.js';

@Injectable()
export class ExamPenaltyService {
  constructor(
    @InjectRepository(ExamAnswer)
    private readonly answerRepository: Repository<ExamAnswer>,
    private readonly transactionService: TransactionService,
    private readonly examService: ExamService,
    private readonly examReviewService: ExamReviewService,
    private readonly examMarkingService: ExamMarkingService,
    private readonly penaltyService: PenaltyService,
    private readonly completionService: CompletionService,
  ) {}

  async findPenaltyLogs(
    answerId: string,
    user: LoggedInUser,
  ): Promise<PenaltyLogResponseDto[]> {
    const { manager } = this.answerRepository;
    const answer = await this.examReviewService.findAnswerOrFail(
      answerId,
      manager,
    );
    await this.examService.findStaffExamOrFail(
      answer.attempt.examId,
      user,
      manager,
    );

    return this.penaltyService.findPenaltyLogs(PenaltySource.Exam, answerId);
  }

  // Counts as the review of a flagged answer
  async suggestPenalty(
    answerId: string,
    penaltyDto: PenaltyDto,
    user: LoggedInUser,
  ): Promise<ExamReviewAnswerDto> {
    return this.transactionService.run(async ({ manager, addEvent }) => {
      const answer = await this.lockAnswerOrFail(answerId, manager);
      await this.examService.findStaffExamOrFail(
        answer.attempt.examId,
        user,
        manager,
      );
      if (!answer.isFlagged) {
        throw new ConflictException('Flag the answer before you suggest this');
      }

      this.penaltyService.suggestPenalty(answer, penaltyDto, user.id);
      this.markReviewed(answer, user.id);
      await manager.save(answer);
      addEvent({
        ...this.createEvent(AppEventName.PenaltySuggested, answer, []),
        recipients: { includesAdmins: true },
      });

      return ExamReviewAnswerDto.fromAnswer(answer);
    });
  }

  async rejectSuggestion(answerId: string): Promise<ExamReviewAnswerDto> {
    return this.transactionService.run(async (transaction) => {
      const { manager } = transaction;
      const answer = await this.lockAnswerOrFail(answerId, manager);
      if (!answer.suggestedById) {
        throw new ConflictException('This answer has no suggested penalty');
      }

      this.tellSuggester(answer, transaction);
      this.penaltyService.clearSuggestion(answer);
      await manager.save(answer);

      return ExamReviewAnswerDto.fromAnswer(answer);
    });
  }

  async applyPenalty(
    answerId: string,
    penaltyDto: PenaltyDto,
    adminId: string,
  ): Promise<ExamReviewAnswerDto> {
    return this.transactionService.run(async (transaction) => {
      const { manager, addEvent } = transaction;
      const answer = await this.lockAnswerOrFail(answerId, manager);
      this.tellSuggester(answer, transaction);
      await this.penaltyService.applyPenalty(answer, penaltyDto, {
        source: PenaltySource.Exam,
        studentId: answer.attempt.studentId,
        adminId,
        manager,
      });
      this.markReviewed(answer, adminId);
      await manager.save(answer);
      await this.updateResult(answer.attempt, penaltyDto.reason, transaction);
      addEvent({
        ...this.createEvent(AppEventName.PenaltyApplied, answer, [
          answer.attempt.studentId,
        ]),
        details: { reason: penaltyDto.reason },
      });

      return ExamReviewAnswerDto.fromAnswer(answer);
    });
  }

  async removePenalty(
    answerId: string,
    adminId: string,
  ): Promise<ExamReviewAnswerDto> {
    return this.transactionService.run(async (transaction) => {
      const { manager, addEvent } = transaction;
      const answer = await this.lockAnswerOrFail(answerId, manager);
      await this.penaltyService.removePenalty(answer, {
        source: PenaltySource.Exam,
        studentId: answer.attempt.studentId,
        adminId,
        manager,
      });
      await manager.save(answer);
      await this.updateResult(answer.attempt, '', transaction);
      addEvent(
        this.createEvent(AppEventName.PenaltyRemoved, answer, [
          answer.attempt.studentId,
        ]),
      );

      return ExamReviewAnswerDto.fromAnswer(answer);
    });
  }

  // The attempt is locked, so two penalties on it cannot use an old score
  private async lockAnswerOrFail(
    answerId: string,
    manager: EntityManager,
  ): Promise<ExamAnswer> {
    const { attemptId } = await this.examReviewService.findAnswerOrFail(
      answerId,
      manager,
    );
    await manager.findOneOrFail(ExamAttempt, {
      where: { id: attemptId },
      lock: { mode: 'pessimistic_write' },
    });
    const answer = await this.examReviewService.findAnswerOrFail(
      answerId,
      manager,
    );
    this.examReviewService.checkIsCode(answer);

    return answer;
  }

  private markReviewed(answer: ExamAnswer, userId: string): void {
    answer.reviewedById = answer.reviewedById ?? userId;
    answer.reviewedAt = answer.reviewedAt ?? new Date();
  }

  private async updateResult(
    attempt: ExamAttempt,
    reason: string,
    transaction: Transaction,
  ): Promise<void> {
    const { manager } = transaction;
    const wasPassed = attempt.isPassed;
    await this.examMarkingService.updateScore(attempt, manager);
    // An unpublished result has not completed anything yet
    if (attempt.status !== ExamAttemptStatus.Published) {
      return;
    }

    const { examId, studentId } = attempt;
    const exam = await manager.findOneOrFail(Exam, {
      where: { id: examId },
      withDeleted: true,
    });
    const hasPassed = await manager.existsBy(ExamAttempt, {
      examId,
      studentId,
      status: ExamAttemptStatus.Published,
      isPassed: true,
    });
    const isCounted =
      exam.isMandatory && exam.isPublished && exam.deletedAt === null;
    if (wasPassed && !hasPassed && isCounted) {
      await this.completionService.holdCompletion(
        { courseId: exam.courseId, studentId, reason },
        transaction,
      );
      return;
    }

    await this.completionService.updateStudents(
      exam.courseId,
      [studentId],
      transaction,
    );
  }

  private tellSuggester(answer: ExamAnswer, { addEvent }: Transaction): void {
    if (answer.suggestedById) {
      addEvent(
        this.createEvent(AppEventName.PenaltyDecided, answer, [
          answer.suggestedById,
        ]),
      );
    }
  }

  private createEvent(
    name: AppEventName,
    answer: ExamAnswer,
    userIds: string[],
  ): AppEvent {
    return {
      name,
      recipients: { userIds },
      details: { reason: answer.suggestedReason ?? undefined },
      link: `/exam-attempts/${answer.attemptId}`,
    };
  }
}
