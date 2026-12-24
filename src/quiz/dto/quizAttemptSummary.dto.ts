import {
  QuizAttempt,
  QuizAttemptStatus,
} from '../entity/quizAttempt.entity.js';

export class QuizAttemptSummaryDto {
  id: string;
  quizId: string;
  studentId: string;
  status: QuizAttemptStatus;
  passPercent: number;
  scorePercent: number | null;
  isPassed: boolean;
  startedAt: Date;
  submittedAt: Date | null;

  static fromEntity(attempt: QuizAttempt): QuizAttemptSummaryDto {
    return {
      id: attempt.id,
      quizId: attempt.quizId,
      studentId: attempt.studentId,
      status: attempt.status,
      passPercent: attempt.passPercent,
      scorePercent: attempt.scorePercent,
      isPassed: attempt.isPassed,
      startedAt: attempt.startedAt,
      submittedAt: attempt.submittedAt,
    };
  }
}
