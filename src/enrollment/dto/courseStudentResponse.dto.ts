import { fullName } from '../../common/utils/fullName.js';
import { Enrollment, EnrollmentStatus } from '../entity/enrollment.entity.js';

export class CourseStudentResponseDto {
  studentId: string;
  studentName: string;
  status: EnrollmentStatus;
  progressPercent: number;
  enrolledAt: Date;
  lastAccessedAt: Date | null;
  completedAt: Date | null;

  // Needs the student relation to be loaded
  static fromEntity(enrollment: Enrollment): CourseStudentResponseDto {
    return {
      studentId: enrollment.studentId,
      studentName: fullName(enrollment.student),
      status: enrollment.status,
      progressPercent: enrollment.progressPercent,
      enrolledAt: enrollment.enrolledAt,
      lastAccessedAt: enrollment.lastAccessedAt,
      completedAt: enrollment.completedAt,
    };
  }
}
