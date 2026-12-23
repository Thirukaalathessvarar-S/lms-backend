import {
  Enrollment,
  EnrollmentStatus,
  EnrollmentType,
} from '../entity/enrollment.entity.js';

const INACTIVE_AFTER_DAYS = 10;
const MILLISECONDS_PER_DAY = 24 * 60 * 60 * 1000;

export class EnrollmentResponseDto {
  id: string;
  courseId: string;
  status: EnrollmentStatus;
  type: EnrollmentType;
  progressPercent: number;
  isInactive: boolean;
  enrolledAt: Date;
  expiresAt: Date | null;
  lastAccessedAt: Date | null;
  completedAt: Date | null;

  static fromEntity(enrollment: Enrollment): EnrollmentResponseDto {
    return {
      id: enrollment.id,
      courseId: enrollment.courseId,
      status: enrollment.status,
      type: enrollment.type,
      progressPercent: enrollment.progressPercent,
      isInactive: isInactive(enrollment),
      enrolledAt: enrollment.enrolledAt,
      expiresAt: enrollment.expiresAt,
      lastAccessedAt: enrollment.lastAccessedAt,
      completedAt: enrollment.completedAt,
    };
  }
}

function isInactive(enrollment: Enrollment): boolean {
  if (enrollment.status === EnrollmentStatus.Completed) {
    return false;
  }

  const lastActiveAt = enrollment.lastAccessedAt ?? enrollment.enrolledAt;
  const daysSinceActive =
    (Date.now() - lastActiveAt.getTime()) / MILLISECONDS_PER_DAY;

  return daysSinceActive > INACTIVE_AFTER_DAYS;
}
