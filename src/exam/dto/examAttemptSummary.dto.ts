import {
  ExamAttempt,
  ExamAttemptStatus,
} from '../entity/examAttempt.entity.js';

export class ExamAttemptSummaryDto {
  id: string;
  examId: string;
  studentId: string;
  status: ExamAttemptStatus;
  startedAt: Date;
  deadlineAt: Date;
  submittedAt: Date | null;
  passPercent: number;
  scorePercent: number | null;
  isPassed: boolean | null;
  publishedAt: Date | null;

  static fromEntity(attempt: ExamAttempt): ExamAttemptSummaryDto {
    return {
      id: attempt.id,
      examId: attempt.examId,
      studentId: attempt.studentId,
      status: attempt.status,
      startedAt: attempt.startedAt,
      deadlineAt: attempt.deadlineAt,
      submittedAt: attempt.submittedAt,
      passPercent: attempt.passPercent,
      scorePercent: attempt.scorePercent,
      isPassed: attempt.isPassed,
      publishedAt: attempt.publishedAt,
    };
  }

  // The student learns the result only when the teacher publishes it
  static forStudent(attempt: ExamAttempt): ExamAttemptSummaryDto {
    const summary = ExamAttemptSummaryDto.fromEntity(attempt);
    if (attempt.status === ExamAttemptStatus.Published) {
      return summary;
    }

    return { ...summary, scorePercent: null, isPassed: null };
  }
}
