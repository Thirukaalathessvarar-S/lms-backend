import type { CertificateService } from '../certificate/certificate.service.js';
import { AppEventName } from '../common/event/appEvent.js';
import { createTestTransaction } from '../common/transaction/createTestTransaction.js';
import {
  type Enrollment,
  EnrollmentStatus,
} from '../enrollment/entity/enrollment.entity.js';
import { Exam } from '../exam/entity/exam.entity.js';
import { CompletionService } from './completion.service.js';
import type { CompletionQueryService } from './completionQuery.service.js';

type Situation = {
  completedLessons?: number;
  requiredAssignments?: number;
  passedAssignments?: number;
  mandatoryExams?: number;
  passedExams?: number;
  isBlocked?: boolean;
};

const HELD_DATE = new Date('2026-01-01');
const TOTAL_LESSONS = 3;

function createServiceFor(
  situation: Situation,
  difference: Partial<Enrollment> = {},
) {
  const enrollment = {
    id: 'enrollment-1',
    courseId: 'course-1',
    studentId: 'student-1',
    status: EnrollmentStatus.Active,
    progressPercent: 0,
    completedAt: null,
    heldCompletedAt: null,
    ...difference,
  } as Enrollment;
  const countFor = (count = 0) => new Map([['student-1', count]]);
  const queries = {
    completeLessons: vi.fn(),
    countLessons: async () => TOTAL_LESSONS,
    countCompletedLessons: async () => countFor(situation.completedLessons),
    countPassedAssignments: async () => countFor(situation.passedAssignments),
    countPassedExams: async () => countFor(situation.passedExams),
    findBlockedStudentIds: async () =>
      new Set(situation.isBlocked ? ['student-1'] : []),
    unlockExams: vi.fn().mockResolvedValue([]),
  };
  const { transaction, events } = createTestTransaction({
    find: async () => [enrollment],
    countBy: async (entity: unknown) =>
      (entity === Exam
        ? situation.mandatoryExams
        : situation.requiredAssignments) ?? 0,
    findOneByOrFail: async () => ({ title: 'Forex' }),
    save: vi.fn(),
  });
  const certificateService = {
    issueCertificates: vi.fn(),
    revokeForPenalty: vi.fn(),
  };
  const completionService = new CompletionService(
    certificateService as unknown as CertificateService,
    queries as unknown as CompletionQueryService,
  );

  return {
    update: () =>
      completionService.updateStudents('course-1', ['student-1'], transaction),
    hold: () =>
      completionService.holdCompletion(
        { courseId: 'course-1', studentId: 'student-1', reason: 'Copied' },
        transaction,
      ),
    enrollment,
    queries,
    certificateService,
    events,
  };
}

describe('CompletionService', () => {
  it('saves a rounded down percentage while lessons are left', async () => {
    const { update, enrollment, queries } = createServiceFor({
      completedLessons: 2,
    });

    await update();

    expect(enrollment.progressPercent).toBe(66);
    expect(queries.unlockExams).not.toHaveBeenCalled();
  });

  it('completes the course and issues a certificate after the last lesson', async () => {
    const { update, enrollment, certificateService, events } = createServiceFor(
      { completedLessons: 3 },
    );

    await update();

    expect(enrollment.status).toBe(EnrollmentStatus.Completed);
    expect(certificateService.issueCertificates).toHaveBeenCalledOnce();
    expect(events[0].name).toBe(AppEventName.CourseCompleted);
  });

  it('waits for the required assignments before it unlocks the exams', async () => {
    const { update, enrollment, queries } = createServiceFor({
      completedLessons: 3,
      requiredAssignments: 1,
    });

    await update();

    expect(enrollment.status).toBe(EnrollmentStatus.Active);
    expect(queries.unlockExams).not.toHaveBeenCalled();
  });

  it('unlocks the exams but waits for the mandatory one', async () => {
    const { update, enrollment, queries } = createServiceFor({
      completedLessons: 3,
      mandatoryExams: 1,
    });

    await update();

    expect(enrollment.status).toBe(EnrollmentStatus.Active);
    expect(queries.unlockExams).toHaveBeenCalledOnce();
  });

  it('keeps a completed course completed when lessons are added', async () => {
    const { update, enrollment, certificateService } = createServiceFor(
      { completedLessons: 1 },
      { status: EnrollmentStatus.Completed, progressPercent: 100 },
    );

    await update();

    expect(enrollment.status).toBe(EnrollmentStatus.Completed);
    expect(certificateService.issueCertificates).not.toHaveBeenCalled();
  });

  it('takes the completion and the certificate away after a penalty', async () => {
    const { hold, enrollment, certificateService } = createServiceFor(
      {},
      { status: EnrollmentStatus.Completed, completedAt: HELD_DATE },
    );

    await hold();

    expect(enrollment).toMatchObject({
      status: EnrollmentStatus.Active,
      completedAt: null,
      heldCompletedAt: HELD_DATE,
    });
    expect(certificateService.revokeForPenalty).toHaveBeenCalledOnce();
  });

  it('keeps the course open while the penalty stands in the way', async () => {
    const { update, enrollment } = createServiceFor(
      { completedLessons: 3, isBlocked: true },
      { heldCompletedAt: HELD_DATE },
    );

    await update();

    expect(enrollment.status).toBe(EnrollmentStatus.Active);
  });

  it('gives the first completion back, even when lessons were added since', async () => {
    const { update, enrollment } = createServiceFor(
      { completedLessons: 2 },
      { heldCompletedAt: HELD_DATE },
    );

    await update();

    expect(enrollment.status).toBe(EnrollmentStatus.Completed);
    expect(enrollment.completedAt).toBe(HELD_DATE);
  });
});
