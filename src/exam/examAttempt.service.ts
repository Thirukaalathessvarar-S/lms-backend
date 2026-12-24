import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { type EntityManager, LessThan, MoreThan, Repository } from 'typeorm';
import type { LoggedInUser } from '../common/decorators/currentUser.decorator.js';
import { AppEventName } from '../common/event/appEvent.js';
import { TransactionService } from '../common/transaction/transaction.service.js';
import { isUniqueViolation } from '../common/utils/isUniqueViolation.js';
import {
  type FileUploadAnswer,
  parseAnswer,
  type QuestionAnswer,
} from '../question/questionAnswer.js';
import { QuestionSetService } from '../question/questionSet.service.js';
import type { FileUploadSettings } from '../question/questionSettings.js';
import { QuestionType } from '../question/questionType.js';
import { createShownQuestions } from '../question/utils/shownQuestion.js';
import { UploadRequestDto } from '../storage/dto/uploadRequest.dto.js';
import { UploadResponseDto } from '../storage/dto/uploadResponse.dto.js';
import { type FileRules, StorageService } from '../storage/storage.service.js';
import { ExamAttemptSummaryDto } from './dto/examAttemptSummary.dto.js';
import { Exam } from './entity/exam.entity.js';
import { ExamAnswer } from './entity/examAnswer.entity.js';
import { ExamAttempt, ExamAttemptStatus } from './entity/examAttempt.entity.js';
import { ExamOverride } from './entity/examOverride.entity.js';
import { ExamQuestion } from './entity/examQuestion.entity.js';
import { ExamService } from './exam.service.js';
import { type ExamAccess, ExamAccessService } from './examAccess.service.js';
import { ExamMarkingService } from './examMarking.service.js';
import { ExamPenaltyQueryService } from './examPenaltyQuery.service.js';
import { EXAM_TABLES } from './examTables.js';
import { findDeadline } from './utils/findDeadline.js';
import { pickQuestions } from './utils/pickQuestions.js';

const MILLISECONDS_PER_HOUR = 60 * 60 * 1000;
const MAX_CLOSED_PER_RUN = 500;

// What a student does in an exam: start, answer and submit
@Injectable()
export class ExamAttemptService {
  constructor(
    @InjectRepository(ExamAttempt)
    private readonly attemptRepository: Repository<ExamAttempt>,
    private readonly transactionService: TransactionService,
    private readonly examService: ExamService,
    private readonly examAccessService: ExamAccessService,
    private readonly examMarkingService: ExamMarkingService,
    private readonly examPenaltyQueryService: ExamPenaltyQueryService,
    private readonly questionSetService: QuestionSetService,
    private readonly storageService: StorageService,
  ) {}

  // Starting again returns the attempt that is still running
  async startAttempt(
    examId: string,
    user: LoggedInUser,
  ): Promise<ExamAttemptSummaryDto> {
    const exam = await this.examService.findExamOrFail(examId);
    await this.examService.checkIsOpenToStudent(exam, user.id);
    await this.closeOverdueAttempts({ examId, studentId: user.id });

    const pastAttempts = await this.attemptRepository.find({
      where: { examId, studentId: user.id },
      order: { startedAt: 'DESC' },
    });
    const runningAttempt = pastAttempts.find(
      (attempt) => attempt.status === ExamAttemptStatus.InProgress,
    );
    if (runningAttempt) {
      return ExamAttemptSummaryDto.forStudent(runningAttempt);
    }

    const access = await this.examAccessService.findAccess(
      exam,
      user.id,
      this.attemptRepository.manager,
    );
    this.checkIsOpen(access);
    this.checkCanRetake(exam, access, pastAttempts);
    const hasPenalty = await this.checkPenaltyIsForgiven(exam, user.id);
    const attempt = await this.createAttempt(exam, access, {
      studentId: user.id,
      seenIds: hasPenalty ? this.findSeenIds(pastAttempts) : new Set(),
    });

    return ExamAttemptSummaryDto.forStudent(attempt);
  }

  async saveAnswer(
    ids: { attemptId: string; questionId: string },
    submittedAnswer: object | null,
    studentId: string,
  ): Promise<void> {
    const { attemptId, questionId } = ids;
    const question = await this.findQuestionOrFail(ids, studentId);
    const answer = parseAnswer(question.type, submittedAnswer);
    await this.checkFiles(attemptId, question, answer);

    await this.transactionService.run(async ({ manager }) => {
      // The lock stops a late save from slipping in while the attempt closes
      await this.lockRunningOrFail(attemptId, studentId, manager);
      await manager.upsert(ExamAnswer, { attemptId, questionId, answer }, [
        'attemptId',
        'questionId',
      ]);
    });
  }

  async createUpload(
    ids: { attemptId: string; questionId: string },
    uploadRequest: UploadRequestDto,
    studentId: string,
  ): Promise<UploadResponseDto> {
    const question = await this.findQuestionOrFail(ids, studentId);
    if (question.type !== QuestionType.FileUpload) {
      throw new BadRequestException('This question takes no files');
    }

    return this.storageService.createUpload(
      uploadRequest,
      this.fileRules(ids.attemptId, question),
    );
  }

  async submitAttempt(
    attemptId: string,
    studentId: string,
  ): Promise<ExamAttemptSummaryDto> {
    await this.closeOverdueAttempts({ id: attemptId, studentId });

    return this.transactionService.run(async (transaction) => {
      const attempt = await this.lockRunningOrFail(
        attemptId,
        studentId,
        transaction.manager,
      );
      await this.examMarkingService.closeAttempt(
        attempt,
        new Date(),
        transaction,
      );

      return ExamAttemptSummaryDto.forStudent(attempt);
    });
  }

  // Submits attempts whose time is over. The 15-minute job closes all of them,
  // and anyone who opens an attempt closes that one at once.
  async closeOverdueAttempts(
    filter: { id?: string; examId?: string; studentId?: string } = {},
  ): Promise<void> {
    const overdueAttempts = await this.attemptRepository.find({
      select: { id: true },
      where: {
        ...filter,
        status: ExamAttemptStatus.InProgress,
        deadlineAt: LessThan(new Date()),
      },
      order: { deadlineAt: 'ASC' },
      take: MAX_CLOSED_PER_RUN,
    });

    // One transaction each, so a problem with one attempt leaves the others
    // submitted
    for (const { id } of overdueAttempts) {
      await this.closeOverdueAttempt(id);
    }
  }

  private async closeOverdueAttempt(attemptId: string): Promise<void> {
    await this.transactionService.run(async (transaction) => {
      const { manager, addEvent } = transaction;
      const attempt = await manager.findOne(ExamAttempt, {
        where: {
          id: attemptId,
          status: ExamAttemptStatus.InProgress,
          deadlineAt: LessThan(new Date()),
        },
        lock: { mode: 'pessimistic_write' },
      });
      // Someone else closed it, or an override gave more time
      if (!attempt) {
        return;
      }

      await this.examMarkingService.closeAttempt(
        attempt,
        attempt.deadlineAt,
        transaction,
      );
      addEvent({
        name: AppEventName.ExamAutoSubmitted,
        recipients: { userIds: [attempt.studentId] },
        details: {},
        link: `/exam-attempts/${attempt.id}`,
      });
    });
  }

  private checkIsOpen(access: ExamAccess): void {
    if (!access.isUnlocked) {
      throw new ForbiddenException(
        'Complete all lessons and required assignments first',
      );
    }
    if (!access.opensAt || !access.closesAt) {
      throw new ForbiddenException('Your batch has no time for this exam');
    }

    const now = new Date();
    if (now < access.opensAt) {
      throw new ForbiddenException('This exam is not open yet');
    }
    if (now >= access.closesAt) {
      throw new ForbiddenException('This exam is closed');
    }
  }

  private checkCanRetake(
    exam: Exam,
    access: ExamAccess,
    pastAttempts: ExamAttempt[],
  ): void {
    const lastAttempt = pastAttempts.at(0);
    if (!lastAttempt) {
      return;
    }
    if (!lastAttempt.publishedAt) {
      throw new ConflictException('Wait for the result of your last attempt');
    }
    if (pastAttempts.some((attempt) => attempt.isPassed)) {
      throw new ConflictException('You have already passed this exam');
    }
    if (pastAttempts.length >= exam.maxAttempts + access.extraAttempts) {
      throw new ConflictException('You have no attempts left');
    }

    const waitMilliseconds = exam.retryWaitHours * MILLISECONDS_PER_HOUR;
    const canStartAt = lastAttempt.publishedAt.getTime() + waitMilliseconds;
    if (Date.now() < canStartAt) {
      throw new ConflictException(
        `You can try again after ${new Date(canStartAt).toISOString()}`,
      );
    }
  }

  // After a penalty someone has to allow the next attempt, even when attempts
  // are left. Returns whether there was a penalty.
  private async checkPenaltyIsForgiven(
    exam: Exam,
    studentId: string,
  ): Promise<boolean> {
    const { manager } = this.attemptRepository;
    const [lastPenaltyAt] = await this.examPenaltyQueryService.findPenaltyDates(
      { studentId, courseId: exam.courseId, examId: exam.id },
      manager,
    );
    if (!lastPenaltyAt) {
      return false;
    }

    const isForgiven = await manager.existsBy(ExamOverride, {
      examId: exam.id,
      studentId,
      extraAttempts: MoreThan(0),
      createdAt: MoreThan(lastPenaltyAt),
    });
    if (!isForgiven) {
      throw new ForbiddenException(
        'After a penalty your teacher has to allow another attempt',
      );
    }

    return true;
  }

  private findSeenIds(pastAttempts: ExamAttempt[]): Set<string> {
    const seenIds = pastAttempts.flatMap((attempt) =>
      attempt.pickedOrder.map((shown) => shown.questionId),
    );

    return new Set(seenIds);
  }

  private async createAttempt(
    exam: Exam,
    access: ExamAccess,
    student: { studentId: string; seenIds: Set<string> },
  ): Promise<ExamAttempt> {
    const pool = await this.questionSetService.findQuestions(
      EXAM_TABLES,
      exam.id,
      this.attemptRepository.manager,
    );
    const questions = pickQuestions(pool, exam.questionCount, student.seenIds);
    const startedAt = new Date();
    const attempt = this.attemptRepository.create({
      examId: exam.id,
      studentId: student.studentId,
      passPercent: exam.passPercent,
      pickedOrder: createShownQuestions(questions),
      startedAt,
      deadlineAt: findDeadline(exam, access, startedAt),
    });

    try {
      return await this.attemptRepository.save(attempt);
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new ConflictException(
          'This exam was just started. Open it again',
        );
      }
      throw error;
    }
  }

  private async findQuestionOrFail(
    ids: { attemptId: string; questionId: string },
    studentId: string,
  ): Promise<ExamQuestion> {
    const { attemptId, questionId } = ids;
    await this.closeOverdueAttempts({ id: attemptId, studentId });
    const attempt = await this.attemptRepository.findOneBy({
      id: attemptId,
      studentId,
    });
    this.checkIsRunning(attempt);
    const isInAttempt = attempt?.pickedOrder.some(
      (shown) => shown.questionId === questionId,
    );
    if (!isInAttempt) {
      throw new NotFoundException('This question is not in your exam');
    }

    return this.attemptRepository.manager.findOneOrFail(ExamQuestion, {
      where: { id: questionId },
      withDeleted: true,
    });
  }

  private async lockRunningOrFail(
    attemptId: string,
    studentId: string,
    manager: EntityManager,
  ): Promise<ExamAttempt> {
    const attempt = await manager.findOne(ExamAttempt, {
      where: { id: attemptId, studentId },
      lock: { mode: 'pessimistic_write' },
    });

    return this.checkIsRunning(attempt);
  }

  private checkIsRunning(attempt: ExamAttempt | null): ExamAttempt {
    if (!attempt) {
      throw new NotFoundException('Attempt not found');
    }
    const isRunning =
      attempt.status === ExamAttemptStatus.InProgress &&
      attempt.deadlineAt > new Date();
    if (!isRunning) {
      throw new ConflictException('This exam is already submitted');
    }

    return attempt;
  }

  private async checkFiles(
    attemptId: string,
    question: ExamQuestion,
    answer: QuestionAnswer | null,
  ): Promise<void> {
    if (question.type !== QuestionType.FileUpload || answer === null) {
      return;
    }

    const { files } = answer as FileUploadAnswer;
    const rules = this.fileRules(attemptId, question);
    await Promise.all(
      files.map((file) => this.storageService.checkUploaded(file, rules)),
    );
  }

  private fileRules(attemptId: string, question: ExamQuestion): FileRules {
    const settings = question.settings as FileUploadSettings;

    return {
      folder: `exams/${attemptId}`,
      allowedTypes: settings.allowedFileTypes,
      maxSizeBytes: settings.maxFileSizeBytes,
    };
  }
}
