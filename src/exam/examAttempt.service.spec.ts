import { ConflictException, ForbiddenException } from '@nestjs/common';
import type { Repository } from 'typeorm';
import { Role } from '../common/constants/role.js';
import { createTestTransaction } from '../common/transaction/createTestTransaction.js';
import type { QuestionSetService } from '../question/questionSet.service.js';
import { QuestionType } from '../question/questionType.js';
import type { StorageService } from '../storage/storage.service.js';
import type { Exam } from './entity/exam.entity.js';
import { ExamAttempt, ExamAttemptStatus } from './entity/examAttempt.entity.js';
import type { ExamService } from './exam.service.js';
import type { ExamAccess, ExamAccessService } from './examAccess.service.js';
import { ExamAttemptService } from './examAttempt.service.js';
import type { ExamMarkingService } from './examMarking.service.js';
import type { ExamPenaltyQueryService } from './examPenaltyQuery.service.js';

const HOUR = 60 * 60 * 1000;
const student = { id: 'student-1', role: Role.Student };
const exam = {
  id: 'exam-1',
  courseId: 'course-1',
  timeLimitSeconds: 600,
  questionCount: 1,
  passPercent: 50,
  maxAttempts: 2,
  retryWaitHours: 24,
} as Exam;
const questions = ['question-1', 'question-2'].map((id) => ({
  id,
  type: QuestionType.Essay,
  settings: {},
  options: [],
}));

function hoursAgo(hours: number): Date {
  return new Date(Date.now() - hours * HOUR);
}

function createPastAttempt(
  difference: Partial<ExamAttempt> = {},
): Partial<ExamAttempt> {
  return {
    id: 'old-attempt',
    status: ExamAttemptStatus.Published,
    publishedAt: hoursAgo(48),
    isPassed: false,
    pickedOrder: [{ questionId: 'question-1', optionIds: [], texts: [] }],
    ...difference,
  };
}

type Situation = {
  pastAttempts?: Partial<ExamAttempt>[];
  access?: Partial<ExamAccess>;
  penaltyDates?: Date[];
  isForgiven?: boolean;
  overdueAttempt?: Partial<ExamAttempt>;
};

function createServiceFor(situation: Situation) {
  const access = {
    isUnlocked: true,
    opensAt: hoursAgo(1),
    closesAt: hoursAgo(-1),
    extraSeconds: 0,
    extraAttempts: 0,
    ...situation.access,
  };
  const attemptRepository = {
    manager: { existsBy: async () => situation.isForgiven ?? false },
    // The first list holds the attempts whose time is over
    find: vi
      .fn()
      .mockResolvedValueOnce(
        situation.overdueAttempt ? [situation.overdueAttempt] : [],
      )
      .mockResolvedValue(situation.pastAttempts ?? []),
    create: vi.fn((values) => values),
    save: vi.fn(async (attempt) => attempt),
  };
  const { transactionService, events } = createTestTransaction({
    findOne: async () => situation.overdueAttempt ?? null,
  });
  const examMarkingService = { closeAttempt: vi.fn() };
  const examAttemptService = new ExamAttemptService(
    attemptRepository as unknown as Repository<ExamAttempt>,
    transactionService,
    {
      findExamOrFail: async () => exam,
      checkIsOpenToStudent: vi.fn(),
    } as unknown as ExamService,
    { findAccess: async () => access } as unknown as ExamAccessService,
    examMarkingService as unknown as ExamMarkingService,
    {
      findPenaltyDates: async () => situation.penaltyDates ?? [],
    } as unknown as ExamPenaltyQueryService,
    { findQuestions: async () => questions } as unknown as QuestionSetService,
    {} as StorageService,
  );

  return { examAttemptService, attemptRepository, examMarkingService, events };
}

describe('ExamAttemptService', () => {
  it('starts an attempt with the number of questions the exam asks for', async () => {
    const { examAttemptService, attemptRepository } = createServiceFor({});

    await examAttemptService.startAttempt('exam-1', student);

    const [attempt] = attemptRepository.save.mock.calls[0];
    expect(attempt.pickedOrder).toHaveLength(1);
  });

  it('returns the attempt that is still running', async () => {
    const { examAttemptService, attemptRepository } = createServiceFor({
      pastAttempts: [
        createPastAttempt({
          id: 'running',
          status: ExamAttemptStatus.InProgress,
        }),
      ],
    });

    const attempt = await examAttemptService.startAttempt('exam-1', student);

    expect(attempt.id).toBe('running');
    expect(attemptRepository.save).not.toHaveBeenCalled();
  });

  it.each<[string, Partial<ExamAccess>]>([
    ['is locked', { isUnlocked: false }],
    ['has no time for the batch', { opensAt: null, closesAt: null }],
    ['is not open yet', { opensAt: hoursAgo(-1) }],
    ['is closed', { closesAt: hoursAgo(1) }],
  ])('does not start an exam that %s', async (_name, access) => {
    const { examAttemptService } = createServiceFor({ access });

    await expect(
      examAttemptService.startAttempt('exam-1', student),
    ).rejects.toThrow(ForbiddenException);
  });

  it.each<[string, Partial<ExamAttempt>[]]>([
    [
      'the last result is not published',
      [
        createPastAttempt({
          status: ExamAttemptStatus.Graded,
          publishedAt: null,
        }),
      ],
    ],
    ['the exam is passed', [createPastAttempt({ isPassed: true })]],
    ['no attempts are left', [createPastAttempt(), createPastAttempt()]],
    [
      'the waiting time is not over',
      [createPastAttempt({ publishedAt: hoursAgo(23) })],
    ],
  ])('does not start again when %s', async (_name, pastAttempts) => {
    const { examAttemptService } = createServiceFor({ pastAttempts });

    await expect(
      examAttemptService.startAttempt('exam-1', student),
    ).rejects.toThrow(ConflictException);
  });

  it('counts the extra attempts of an override', async () => {
    const { examAttemptService, attemptRepository } = createServiceFor({
      pastAttempts: [createPastAttempt(), createPastAttempt()],
      access: { extraAttempts: 1 },
    });

    await examAttemptService.startAttempt('exam-1', student);

    expect(attemptRepository.save).toHaveBeenCalledOnce();
  });

  it('needs a new override after a penalty', async () => {
    const { examAttemptService } = createServiceFor({
      pastAttempts: [createPastAttempt()],
      penaltyDates: [hoursAgo(1)],
    });

    await expect(
      examAttemptService.startAttempt('exam-1', student),
    ).rejects.toThrow(ForbiddenException);
  });

  it('shows unseen questions after a penalty', async () => {
    const { examAttemptService, attemptRepository } = createServiceFor({
      pastAttempts: [createPastAttempt()],
      penaltyDates: [hoursAgo(1)],
      isForgiven: true,
    });

    await examAttemptService.startAttempt('exam-1', student);

    const [attempt] = attemptRepository.save.mock.calls[0];
    expect(attempt.pickedOrder[0].questionId).toBe('question-2');
  });

  it('submits an attempt at its deadline and tells the student', async () => {
    const overdueAttempt = {
      id: 'attempt-1',
      studentId: student.id,
      deadlineAt: hoursAgo(1),
    };
    const { examAttemptService, examMarkingService, events } = createServiceFor(
      { overdueAttempt },
    );

    await examAttemptService.closeOverdueAttempts();

    expect(examMarkingService.closeAttempt).toHaveBeenCalledWith(
      overdueAttempt,
      overdueAttempt.deadlineAt,
      expect.anything(),
    );
    expect(events[0].recipients.userIds).toEqual([student.id]);
  });
});
