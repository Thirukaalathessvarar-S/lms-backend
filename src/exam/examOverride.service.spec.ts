import { ForbiddenException } from '@nestjs/common';
import type { Repository } from 'typeorm';
import { Role } from '../common/constants/role.js';
import { createTestTransaction } from '../common/transaction/createTestTransaction.js';
import type { ExamAttempt } from './entity/examAttempt.entity.js';
import type { ExamOverride } from './entity/examOverride.entity.js';
import type { ExamService } from './exam.service.js';
import type { ExamAccessService } from './examAccess.service.js';
import { ExamOverrideService } from './examOverride.service.js';
import type { ExamPenaltyQueryService } from './examPenaltyQuery.service.js';

const teacher = { id: 'teacher-1', role: Role.Teacher };
const admin = { id: 'admin-1', role: Role.Admin };
const extraAttempt = {
  studentId: 'student-1',
  extraSeconds: 0,
  extendedUntil: null,
  extraAttempts: 1,
  reason: 'Illness',
};

function createServiceWith(
  penaltyCount: number,
  runningAttempt: Partial<ExamAttempt> | null = null,
) {
  const { transactionService, events } = createTestTransaction({
    existsBy: async () => true,
    findOne: async () => runningAttempt,
    save: async (first: unknown, second?: unknown) => second ?? first,
  });
  const access = { extraSeconds: 300, closesAt: null };
  const examOverrideService = new ExamOverrideService(
    {} as Repository<ExamOverride>,
    transactionService,
    {
      findStaffExamOrFail: async () => ({ id: 'e', timeLimitSeconds: 600 }),
    } as unknown as ExamService,
    { findAccess: async () => access } as unknown as ExamAccessService,
    {
      findPenaltyDates: async () => Array(penaltyCount).fill(new Date()),
    } as unknown as ExamPenaltyQueryService,
  );

  return { examOverrideService, events };
}

describe('ExamOverrideService', () => {
  it('lets a teacher allow another attempt after the first penalty', async () => {
    const { examOverrideService, events } = createServiceWith(1);

    await examOverrideService.createOverride('exam-1', extraAttempt, teacher);

    expect(events[0].recipients.userIds).toEqual(['student-1']);
  });

  it('leaves another attempt after the second penalty to an admin', async () => {
    const { examOverrideService } = createServiceWith(2);

    await expect(
      examOverrideService.createOverride('exam-1', extraAttempt, teacher),
    ).rejects.toThrow(ForbiddenException);
    await expect(
      examOverrideService.createOverride('exam-1', extraAttempt, admin),
    ).resolves.toBeDefined();
  });

  it('still lets a teacher give extra time after two penalties', async () => {
    const { examOverrideService } = createServiceWith(2);
    const extraTime = { ...extraAttempt, extraAttempts: 0, extraSeconds: 300 };

    await expect(
      examOverrideService.createOverride('exam-1', extraTime, teacher),
    ).resolves.toBeDefined();
  });

  it('gives extra time to an attempt that is running', async () => {
    const startedAt = new Date();
    const runningAttempt = {
      startedAt,
      deadlineAt: new Date(startedAt.getTime() + 600_000),
    };
    const { examOverrideService } = createServiceWith(0, runningAttempt);
    const extraTime = { ...extraAttempt, extraAttempts: 0, extraSeconds: 300 };

    await examOverrideService.createOverride('exam-1', extraTime, teacher);

    expect(runningAttempt.deadlineAt.getTime()).toBe(
      startedAt.getTime() + 900_000,
    );
  });
});
