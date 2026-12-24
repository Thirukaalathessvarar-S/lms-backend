import type { Exam } from '../entity/exam.entity.js';
import type { ExamAccess } from '../examAccess.service.js';

// The time limit counts from the start, but never runs past the closing time
export function findDeadline(
  exam: Pick<Exam, 'timeLimitSeconds'>,
  access: Pick<ExamAccess, 'extraSeconds' | 'closesAt'>,
  startedAt: Date,
): Date {
  const limitSeconds = exam.timeLimitSeconds + access.extraSeconds;
  const limitEndsAt = startedAt.getTime() + limitSeconds * 1000;
  const closesAt = access.closesAt?.getTime() ?? limitEndsAt;

  return new Date(Math.min(limitEndsAt, closesAt));
}
