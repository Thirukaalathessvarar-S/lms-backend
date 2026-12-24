import type { EntityManager } from 'typeorm';
import { BatchStudent } from '../batch/entity/batchStudent.entity.js';
import { type Exam, ExamMode } from './entity/exam.entity.js';
import { ExamBatch } from './entity/examBatch.entity.js';
import { ExamOverride } from './entity/examOverride.entity.js';
import { ExamUnlock } from './entity/examUnlock.entity.js';
import { type ExamAccess, ExamAccessService } from './examAccess.service.js';
import { findDeadline } from './utils/findDeadline.js';

const UNLOCKED_AT = new Date('2026-01-01T00:00:00Z');
const selfPacedExam = {
  id: 'exam-1',
  mode: ExamMode.SelfPaced,
  windowDays: 7,
} as Exam;
const batchExam = { id: 'exam-1', mode: ExamMode.Batch } as Exam;
const unlock = { examId: 'exam-1', unlockedAt: UNLOCKED_AT } as ExamUnlock;
const examBatch = {
  examId: 'exam-1',
  opensAt: new Date('2026-02-01T09:00:00Z'),
  closesAt: new Date('2026-02-01T12:00:00Z'),
} as ExamBatch;

type Rows = {
  unlocks?: ExamUnlock[];
  examBatches?: ExamBatch[];
  overrides?: Partial<ExamOverride>[];
};

function findAccess(exam: Exam, rows: Rows): Promise<ExamAccess> {
  const overrides = (rows.overrides ?? []).map((override) => ({
    examId: 'exam-1',
    extraSeconds: 0,
    extraAttempts: 0,
    extendedUntil: null,
    ...override,
  }));
  const tables = new Map<unknown, unknown[]>([
    [ExamUnlock, rows.unlocks ?? []],
    [ExamBatch, rows.examBatches ?? []],
    [ExamOverride, overrides],
    [BatchStudent, [{ batchId: 'batch-1' }]],
  ]);
  const manager = { findBy: async (entity: unknown) => tables.get(entity) };

  return new ExamAccessService().findAccess(
    exam,
    'student-1',
    manager as unknown as EntityManager,
  );
}

describe('ExamAccessService', () => {
  it('has no opening time while a self-paced exam is locked', async () => {
    const access = await findAccess(selfPacedExam, {});

    expect(access).toMatchObject({ isUnlocked: false, opensAt: null });
  });

  it('closes a self-paced exam some days after it was unlocked', async () => {
    const access = await findAccess(selfPacedExam, { unlocks: [unlock] });

    expect(access.closesAt).toEqual(new Date('2026-01-08T00:00:00Z'));
  });

  it('uses the time of the batch', async () => {
    const access = await findAccess(batchExam, {
      unlocks: [unlock],
      examBatches: [examBatch],
    });

    expect(access.opensAt).toEqual(examBatch.opensAt);
    expect(access.closesAt).toEqual(examBatch.closesAt);
  });

  it('has no time for a student whose batch was not chosen', async () => {
    const access = await findAccess(batchExam, { unlocks: [unlock] });

    expect(access).toMatchObject({ isUnlocked: true, opensAt: null });
  });

  it('adds up overrides and never closes earlier because of one', async () => {
    const access = await findAccess(selfPacedExam, {
      unlocks: [unlock],
      overrides: [
        { extraSeconds: 60, extendedUntil: new Date('2026-01-02') },
        { extraSeconds: 30, extraAttempts: 1 },
      ],
    });

    expect(access.extraSeconds).toBe(90);
    expect(access.extraAttempts).toBe(1);
    expect(access.closesAt).toEqual(new Date('2026-01-08T00:00:00Z'));
  });
});

describe('findDeadline', () => {
  const startedAt = new Date('2026-01-01T10:00:00Z');

  it('adds the extra time to the time limit', () => {
    const deadline = findDeadline(
      { timeLimitSeconds: 3600 },
      { extraSeconds: 600, closesAt: new Date('2026-01-02') },
      startedAt,
    );

    expect(deadline).toEqual(new Date('2026-01-01T11:10:00Z'));
  });

  it('ends at the closing time when that comes first', () => {
    const closesAt = new Date('2026-01-01T10:20:00Z');
    const deadline = findDeadline(
      { timeLimitSeconds: 3600 },
      { extraSeconds: 0, closesAt },
      startedAt,
    );

    expect(deadline).toEqual(closesAt);
  });
});
