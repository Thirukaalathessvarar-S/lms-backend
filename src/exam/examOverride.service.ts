import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { type EntityManager, Repository } from 'typeorm';
import { Role } from '../common/constants/role.js';
import type { LoggedInUser } from '../common/decorators/currentUser.decorator.js';
import { PageQueryDto } from '../common/dto/pageQuery.dto.js';
import { AppEventName } from '../common/event/appEvent.js';
import {
  type Transaction,
  TransactionService,
} from '../common/transaction/transaction.service.js';
import { hasMinimumRole } from '../common/utils/hasMinimumRole.js';
import { PagedResult } from '../common/utils/pagedResult.js';
import { Enrollment } from '../enrollment/entity/enrollment.entity.js';
import {
  CreateExamOverrideDto,
  UpdateExamOverrideDto,
} from './dto/examOverride.dto.js';
import { ExamOverrideResponseDto } from './dto/examOverrideResponse.dto.js';
import { Exam } from './entity/exam.entity.js';
import { ExamAttempt, ExamAttemptStatus } from './entity/examAttempt.entity.js';
import { ExamOverride } from './entity/examOverride.entity.js';
import { ExamService } from './exam.service.js';
import { ExamAccessService } from './examAccess.service.js';
import { ExamPenaltyQueryService } from './examPenaltyQuery.service.js';
import { findDeadline } from './utils/findDeadline.js';

// From this many penalised attempts in one course, a teacher can no longer
// allow another one
const ADMIN_ONLY_FROM_PENALTIES = 2;

@Injectable()
export class ExamOverrideService {
  constructor(
    @InjectRepository(ExamOverride)
    private readonly overrideRepository: Repository<ExamOverride>,
    private readonly transactionService: TransactionService,
    private readonly examService: ExamService,
    private readonly examAccessService: ExamAccessService,
    private readonly examPenaltyQueryService: ExamPenaltyQueryService,
  ) {}

  async findOverrides(
    examId: string,
    pageQuery: PageQueryDto,
    user: LoggedInUser,
  ): Promise<PagedResult<ExamOverrideResponseDto>> {
    await this.examService.findStaffExamOrFail(
      examId,
      user,
      this.overrideRepository.manager,
    );
    const [overrides, total] = await this.overrideRepository.findAndCount({
      where: { examId },
      order: { createdAt: 'DESC', id: 'ASC' },
      skip: pageQuery.skip,
      take: pageQuery.limit,
    });
    const overrideResponses = overrides.map((override) =>
      ExamOverrideResponseDto.fromEntity(override),
    );

    return new PagedResult(overrideResponses, total, pageQuery.skip);
  }

  async createOverride(
    examId: string,
    createExamOverrideDto: CreateExamOverrideDto,
    user: LoggedInUser,
  ): Promise<ExamOverrideResponseDto> {
    const { studentId } = createExamOverrideDto;

    return this.transactionService.run(async (transaction) => {
      const { manager, addEvent } = transaction;
      const exam = await this.examService.findStaffExamOrFail(
        examId,
        user,
        manager,
      );
      await this.checkIsStudent(exam, studentId, manager);
      if (createExamOverrideDto.extraAttempts > 0) {
        await this.checkCanAllowAttempt(exam, studentId, { user, manager });
      }

      const override = await manager.save(ExamOverride, {
        examId,
        studentId,
        extraSeconds: createExamOverrideDto.extraSeconds,
        extendedUntil: createExamOverrideDto.extendedUntil,
        extraAttempts: createExamOverrideDto.extraAttempts,
        reason: createExamOverrideDto.reason,
        createdById: user.id,
      });
      await this.updateRunningAttempt(exam, studentId, transaction);
      addEvent({
        name: AppEventName.ExamOverrideGranted,
        recipients: { userIds: [studentId] },
        details: { itemTitle: exam.title, reason: override.reason },
        link: `/exams/${examId}`,
      });

      return ExamOverrideResponseDto.fromEntity(override);
    });
  }

  async updateOverride(
    overrideId: string,
    updateExamOverrideDto: UpdateExamOverrideDto,
    user: LoggedInUser,
  ): Promise<ExamOverrideResponseDto> {
    return this.transactionService.run(async (transaction) => {
      const { manager } = transaction;
      const override = await this.findOverrideOrFail(overrideId, manager);
      const { studentId } = override;
      const exam = await this.examService.findStaffExamOrFail(
        override.examId,
        user,
        manager,
      );
      const { extraAttempts, extendedUntil } = updateExamOverrideDto;
      if (extraAttempts && extraAttempts > override.extraAttempts) {
        await this.checkCanAllowAttempt(exam, studentId, { user, manager });
      }

      override.extraSeconds =
        updateExamOverrideDto.extraSeconds ?? override.extraSeconds;
      override.extraAttempts = extraAttempts ?? override.extraAttempts;
      override.reason = updateExamOverrideDto.reason ?? override.reason;
      // Null is a real value here: it takes the later closing date away
      override.extendedUntil =
        extendedUntil === undefined ? override.extendedUntil : extendedUntil;
      const savedOverride = await manager.save(override);
      await this.updateRunningAttempt(exam, studentId, transaction);

      return ExamOverrideResponseDto.fromEntity(savedOverride);
    });
  }

  async removeOverride(overrideId: string, user: LoggedInUser): Promise<void> {
    await this.transactionService.run(async (transaction) => {
      const { manager } = transaction;
      const override = await this.findOverrideOrFail(overrideId, manager);
      const exam = await this.examService.findStaffExamOrFail(
        override.examId,
        user,
        manager,
      );

      await manager.softDelete(ExamOverride, overrideId);
      await this.updateRunningAttempt(exam, override.studentId, transaction);
    });
  }

  private async findOverrideOrFail(
    overrideId: string,
    manager: EntityManager,
  ): Promise<ExamOverride> {
    const override = await manager.findOneBy(ExamOverride, { id: overrideId });
    if (!override) {
      throw new NotFoundException('Override not found');
    }

    return override;
  }

  private async checkIsStudent(
    exam: Exam,
    studentId: string,
    manager: EntityManager,
  ): Promise<void> {
    const isStudent = await manager.existsBy(Enrollment, {
      courseId: exam.courseId,
      studentId,
    });
    if (!isStudent) {
      throw new ConflictException('This student is not in the course');
    }
  }

  private async checkCanAllowAttempt(
    exam: Exam,
    studentId: string,
    { user, manager }: { user: LoggedInUser; manager: EntityManager },
  ): Promise<void> {
    if (hasMinimumRole(user.role, Role.Admin)) {
      return;
    }

    const penaltyDates = await this.examPenaltyQueryService.findPenaltyDates(
      { studentId, courseId: exam.courseId },
      manager,
    );
    if (penaltyDates.length >= ADMIN_ONLY_FROM_PENALTIES) {
      throw new ForbiddenException(
        'After a second penalty only an admin can allow another attempt',
      );
    }
  }

  // Extra time also helps a student who is writing the exam right now
  private async updateRunningAttempt(
    exam: Exam,
    studentId: string,
    { manager }: Transaction,
  ): Promise<void> {
    const attempt = await manager.findOne(ExamAttempt, {
      where: {
        examId: exam.id,
        studentId,
        status: ExamAttemptStatus.InProgress,
      },
      lock: { mode: 'pessimistic_write' },
    });
    if (!attempt || attempt.deadlineAt < new Date()) {
      return;
    }

    const access = await this.examAccessService.findAccess(
      exam,
      studentId,
      manager,
    );
    attempt.deadlineAt = findDeadline(exam, access, attempt.startedAt);
    await manager.save(attempt);
  }
}
