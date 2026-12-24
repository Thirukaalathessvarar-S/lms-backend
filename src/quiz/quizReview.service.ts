import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { type EntityManager, Repository } from 'typeorm';
import type { LoggedInUser } from '../common/decorators/currentUser.decorator.js';
import { type AppEvent, AppEventName } from '../common/event/appEvent.js';
import {
  type Transaction,
  TransactionService,
} from '../common/transaction/transaction.service.js';
import { CompletionService } from '../completion/completion.service.js';
import { CodeAnswerQueryDto } from '../question/dto/codeAnswerQuery.dto.js';
import { PenaltyDto } from '../question/dto/penalty.dto.js';
import { PenaltyLogResponseDto } from '../question/dto/penaltyLogResponse.dto.js';
import { ReviewAnswerDto } from '../question/dto/reviewAnswer.dto.js';
import { PenaltySource } from '../question/entity/penaltyLog.entity.js';
import { PenaltyService } from '../question/penalty.service.js';
import { QuestionType } from '../question/questionType.js';
import { calculateScore } from '../question/utils/calculateScore.js';
import { selectCodeAnswers } from '../question/utils/selectCodeAnswers.js';
import { AnswerAttempt } from './entity/answerAttempt.entity.js';
import type { Quiz } from './entity/quiz.entity.js';
import { QuizAttempt } from './entity/quizAttempt.entity.js';
import { QuizAttemptService } from './quizAttempt.service.js';

// Flags and penalties on the code answers of quizzes
@Injectable()
export class QuizReviewService {
  constructor(
    @InjectRepository(AnswerAttempt)
    private readonly answerRepository: Repository<AnswerAttempt>,
    private readonly transactionService: TransactionService,
    private readonly quizAttemptService: QuizAttemptService,
    private readonly penaltyService: PenaltyService,
    private readonly completionService: CompletionService,
  ) {}

  async findCodeAnswers(
    quizId: string,
    codeAnswerQuery: CodeAnswerQueryDto,
    user: LoggedInUser,
  ): Promise<ReviewAnswerDto[]> {
    await this.quizAttemptService.checkIsStaff(quizId, user);
    const query = this.answerRepository
      .createQueryBuilder('answer')
      .withDeleted()
      .innerJoinAndSelect('answer.attempt', 'attempt')
      .innerJoinAndSelect('answer.question', 'question')
      .where('attempt.quizId = :quizId', { quizId });
    const answers = await selectCodeAnswers(query, codeAnswerQuery);

    return answers.map((answer) => ReviewAnswerDto.fromEntity(answer));
  }

  async findPenaltyLogs(
    answerId: string,
    user: LoggedInUser,
  ): Promise<PenaltyLogResponseDto[]> {
    const answer = await this.findAnswerOrFail(
      answerId,
      this.answerRepository.manager,
    );
    await this.quizAttemptService.checkIsStaff(answer.attempt.quizId, user);

    return this.penaltyService.findPenaltyLogs(PenaltySource.Quiz, answerId);
  }

  async setFlag(
    answerId: string,
    isFlagged: boolean,
    user: LoggedInUser,
  ): Promise<ReviewAnswerDto> {
    const answer = await this.findCodeAnswerOrFail(answerId, user);

    answer.isFlagged = isFlagged;
    await this.answerRepository.update(answer.id, { isFlagged });

    return ReviewAnswerDto.fromEntity(answer);
  }

  async suggestPenalty(
    answerId: string,
    penaltyDto: PenaltyDto,
    user: LoggedInUser,
  ): Promise<ReviewAnswerDto> {
    const answer = await this.findCodeAnswerOrFail(answerId, user);
    if (!answer.isFlagged) {
      throw new ConflictException('Flag the answer before you suggest this');
    }

    this.penaltyService.suggestPenalty(answer, penaltyDto, user.id);
    await this.transactionService.run(async ({ manager, addEvent }) => {
      await manager.save(answer);
      addEvent({
        ...this.createEvent(AppEventName.PenaltySuggested, answer, []),
        recipients: { includesAdmins: true },
      });
    });

    return ReviewAnswerDto.fromEntity(answer);
  }

  async rejectSuggestion(answerId: string): Promise<ReviewAnswerDto> {
    await this.transactionService.run(async (transaction) => {
      const answer = await this.lockAnswerOrFail(answerId, transaction.manager);
      if (!answer.suggestedById) {
        throw new ConflictException('This answer has no suggested penalty');
      }

      this.tellSuggester(answer, transaction);
      this.penaltyService.clearSuggestion(answer);
      await transaction.manager.save(answer);
    });

    return this.findReviewAnswer(answerId);
  }

  async applyPenalty(
    answerId: string,
    penaltyDto: PenaltyDto,
    adminId: string,
  ): Promise<ReviewAnswerDto> {
    await this.findCodeAnswer(answerId);
    await this.transactionService.run(async (transaction) => {
      const { manager, addEvent } = transaction;
      const answer = await this.lockAnswerOrFail(answerId, manager);
      this.tellSuggester(answer, transaction);
      await this.penaltyService.applyPenalty(answer, penaltyDto, {
        source: PenaltySource.Quiz,
        studentId: answer.attempt.studentId,
        adminId,
        manager,
      });
      await manager.save(answer);
      await this.updateScore(answer, penaltyDto.reason, transaction);
      addEvent({
        ...this.createEvent(AppEventName.PenaltyApplied, answer, [
          answer.attempt.studentId,
        ]),
        details: { reason: penaltyDto.reason },
      });
    });

    return this.findReviewAnswer(answerId);
  }

  async removePenalty(
    answerId: string,
    adminId: string,
  ): Promise<ReviewAnswerDto> {
    await this.transactionService.run(async (transaction) => {
      const { manager, addEvent } = transaction;
      const answer = await this.lockAnswerOrFail(answerId, manager);
      await this.penaltyService.removePenalty(answer, {
        source: PenaltySource.Quiz,
        studentId: answer.attempt.studentId,
        adminId,
        manager,
      });
      await manager.save(answer);
      await this.updateScore(answer, '', transaction);
      addEvent(
        this.createEvent(AppEventName.PenaltyRemoved, answer, [
          answer.attempt.studentId,
        ]),
      );
    });

    return this.findReviewAnswer(answerId);
  }

  private async findAnswerOrFail(
    answerId: string,
    manager: EntityManager,
  ): Promise<AnswerAttempt> {
    const answer = await manager.findOne(AnswerAttempt, {
      where: { id: answerId },
      relations: { attempt: true, question: true },
      withDeleted: true,
    });
    if (!answer) {
      throw new NotFoundException('Answer not found');
    }

    return answer;
  }

  private async findCodeAnswer(answerId: string): Promise<AnswerAttempt> {
    const answer = await this.findAnswerOrFail(
      answerId,
      this.answerRepository.manager,
    );
    if (answer.question.type !== QuestionType.Code) {
      throw new ConflictException('Only code answers can be flagged');
    }

    return answer;
  }

  private async findCodeAnswerOrFail(
    answerId: string,
    user: LoggedInUser,
  ): Promise<AnswerAttempt> {
    const answer = await this.findCodeAnswer(answerId);
    await this.quizAttemptService.checkIsStaff(answer.attempt.quizId, user);

    return answer;
  }

  private async findReviewAnswer(answerId: string): Promise<ReviewAnswerDto> {
    const answer = await this.findAnswerOrFail(
      answerId,
      this.answerRepository.manager,
    );

    return ReviewAnswerDto.fromEntity(answer);
  }

  // The attempt is locked, so two penalties on it cannot use an old score
  private async lockAnswerOrFail(
    answerId: string,
    manager: EntityManager,
  ): Promise<AnswerAttempt> {
    const { attemptId } = await this.findAnswerOrFail(answerId, manager);
    const attempt = await manager.findOneOrFail(QuizAttempt, {
      where: { id: attemptId },
      lock: { mode: 'pessimistic_write' },
    });
    const answer = await manager.findOneByOrFail(AnswerAttempt, {
      id: answerId,
    });
    answer.attempt = attempt;

    return answer;
  }

  private async updateScore(
    { attempt }: AnswerAttempt,
    reason: string,
    transaction: Transaction,
  ): Promise<void> {
    const { manager } = transaction;
    const wasPassed = attempt.isPassed;
    const answers = await manager.findBy(AnswerAttempt, {
      attemptId: attempt.id,
    });
    attempt.scorePercent = calculateScore(answers, answers.length);
    attempt.isPassed = attempt.scorePercent >= attempt.passPercent;
    await manager.save(attempt);

    const quiz = await this.quizAttemptService.findQuizWithLesson(
      attempt.quizId,
      manager,
    );
    const hasLostPass = wasPassed && !(await this.hasPassed(attempt, manager));
    if (hasLostPass && this.isCounted(quiz)) {
      await this.completionService.holdCompletion(
        {
          courseId: quiz.lesson.courseId,
          studentId: attempt.studentId,
          lessonId: quiz.lessonId,
          reason,
        },
        transaction,
      );
      return;
    }

    await this.completionService.updateStudents(
      quiz.lesson.courseId,
      [attempt.studentId],
      transaction,
    );
  }

  private hasPassed(
    attempt: QuizAttempt,
    manager: EntityManager,
  ): Promise<boolean> {
    return manager.existsBy(QuizAttempt, {
      quizId: attempt.quizId,
      studentId: attempt.studentId,
      isPassed: true,
    });
  }

  // A deleted or optional quiz takes no completion away
  private isCounted(quiz: Quiz): boolean {
    const isLive = quiz.deletedAt === null && quiz.lesson.deletedAt === null;

    return isLive && quiz.isRequired;
  }

  private tellSuggester(
    answer: AnswerAttempt,
    { addEvent }: Transaction,
  ): void {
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
    answer: AnswerAttempt,
    userIds: string[],
  ): AppEvent {
    return {
      name,
      recipients: { userIds },
      details: { reason: answer.suggestedReason ?? undefined },
      link: `/quiz-attempts/${answer.attemptId}`,
    };
  }
}
