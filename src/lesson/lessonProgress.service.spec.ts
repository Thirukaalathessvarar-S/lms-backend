import { ConflictException, ForbiddenException } from '@nestjs/common';
import type { Repository } from 'typeorm';
import { Role } from '../common/constants/role.js';
import { createTestTransaction } from '../common/transaction/createTestTransaction.js';
import type { CompletionService } from '../completion/completion.service.js';
import type { EnrollmentService } from '../enrollment/enrollment.service.js';
import type { LessonProgress } from './entity/lessonProgress.entity.js';
import type { LessonAccessService } from './lessonAccess.service.js';
import { LessonProgressService } from './lessonProgress.service.js';

const NOW = new Date('2026-01-01T10:00:00Z');
const student = { id: 'student-1', role: Role.Student };

function secondsAgo(seconds: number): Date {
  return new Date(NOW.getTime() - seconds * 1000);
}

function createServiceWith(
  lessonProgress: Partial<LessonProgress> | null,
  isUnlocked = true,
) {
  const manager = {
    findOne: vi.fn().mockResolvedValue(
      lessonProgress && {
        watchedRanges: [],
        completedAt: null,
        videoFinishedAt: null,
        ...lessonProgress,
      },
    ),
    save: vi.fn(),
    findOneByOrFail: vi.fn().mockResolvedValue({ completedAt: NOW }),
  };
  const completionService = { updateStudents: vi.fn() };
  const lessonAccessService = {
    findOpenLessonOrFail: vi.fn().mockResolvedValue({
      lesson: { id: 'lesson-1', durationSeconds: 100 },
      enrollment: { courseId: 'course-1', studentId: student.id },
      isUnlocked,
    }),
  };
  const lessonProgressService = new LessonProgressService(
    {} as Repository<LessonProgress>,
    createTestTransaction(manager).transactionService,
    completionService as unknown as CompletionService,
    {} as EnrollmentService,
    lessonAccessService as unknown as LessonAccessService,
  );

  return { lessonProgressService, completionService };
}

describe('LessonProgressService', () => {
  beforeEach(() => {
    vi.useFakeTimers({ now: NOW });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('counts at most twice the time that has passed', async () => {
    const { lessonProgressService } = createServiceWith({
      updatedAt: secondsAgo(10),
    });

    const progress = await lessonProgressService.updateProgress(
      'lesson-1',
      { fromSeconds: 0, toSeconds: 100 },
      student,
    );

    expect(progress.watchedSeconds).toBe(20);
    expect(progress.completedAt).toBeNull();
  });

  it('does not complete a lesson when the student skips to the end', async () => {
    const { lessonProgressService } = createServiceWith({
      updatedAt: secondsAgo(1000),
    });

    const progress = await lessonProgressService.updateProgress(
      'lesson-1',
      { fromSeconds: 90, toSeconds: 100 },
      student,
    );

    expect(progress.completedAt).toBeNull();
  });

  it('does not complete a lesson that stops before 90 percent', async () => {
    const { lessonProgressService } = createServiceWith({
      updatedAt: secondsAgo(1000),
    });

    const progress = await lessonProgressService.updateProgress(
      'lesson-1',
      { fromSeconds: 0, toSeconds: 89 },
      student,
    );

    expect(progress.completedAt).toBeNull();
  });

  it('completes a lesson at 90 percent with half of it watched', async () => {
    const { lessonProgressService, completionService } = createServiceWith({
      updatedAt: secondsAgo(1000),
    });

    const progress = await lessonProgressService.updateProgress(
      'lesson-1',
      { fromSeconds: 40, toSeconds: 90 },
      student,
    );

    expect(progress.completedAt).toEqual(NOW);
    expect(completionService.updateStudents).toHaveBeenCalledOnce();
  });

  it('refuses progress on a free preview opened before its turn', async () => {
    const { lessonProgressService } = createServiceWith({}, false);

    await expect(
      lessonProgressService.updateProgress(
        'lesson-1',
        { fromSeconds: 0, toSeconds: 10 },
        student,
      ),
    ).rejects.toThrow(ForbiddenException);
  });

  it('refuses progress on a lesson that was never opened', async () => {
    const { lessonProgressService } = createServiceWith(null);

    await expect(
      lessonProgressService.updateProgress(
        'lesson-1',
        { fromSeconds: 0, toSeconds: 10 },
        student,
      ),
    ).rejects.toThrow(ConflictException);
  });
});
