import type { QuestionContent } from '../../question/questionContent.js';
import { Exam, ExamMode } from '../entity/exam.entity.js';
import type { ExamContent } from '../entity/examRevision.entity.js';
import type { ExamAccess } from '../examAccess.service.js';

export class ExamResponseDto {
  id: string;
  title: string;
  instructions: string;
  isPublished: boolean;
  isMandatory: boolean;
  mode: ExamMode;
  windowDays: number | null;
  timeLimitSeconds: number;
  questionCount: number;
  passPercent: number;
  maxAttempts: number;
  retryWaitHours: number;
  // Only for the staff of the course, because it holds the correct answers
  questions?: QuestionContent[];
  // Only for a student: when this exam is open for them
  isUnlocked?: boolean;
  opensAt?: Date | null;
  closesAt?: Date | null;
  // Set when these values wait for approval and are not live yet
  revisionId: string | null;

  static fromEntity(exam: Exam): ExamResponseDto {
    return {
      id: exam.id,
      title: exam.title,
      instructions: exam.instructions,
      isPublished: exam.isPublished,
      isMandatory: exam.isMandatory,
      mode: exam.mode,
      windowDays: exam.windowDays,
      timeLimitSeconds: exam.timeLimitSeconds,
      questionCount: exam.questionCount,
      passPercent: exam.passPercent,
      maxAttempts: exam.maxAttempts,
      retryWaitHours: exam.retryWaitHours,
      revisionId: null,
    };
  }

  static forStudent(exam: Exam, access: ExamAccess): ExamResponseDto {
    return {
      ...ExamResponseDto.fromEntity(exam),
      timeLimitSeconds: exam.timeLimitSeconds + access.extraSeconds,
      maxAttempts: exam.maxAttempts + access.extraAttempts,
      isUnlocked: access.isUnlocked,
      opensAt: access.opensAt,
      closesAt: access.closesAt,
    };
  }

  static fromContent(
    examId: string,
    content: ExamContent,
    revisionId: string | null,
  ): ExamResponseDto {
    return { ...content, id: examId, revisionId };
  }
}
