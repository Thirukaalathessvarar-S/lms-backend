import { ExamOverride } from '../entity/examOverride.entity.js';

export class ExamOverrideResponseDto {
  id: string;
  examId: string;
  studentId: string;
  extraSeconds: number;
  extendedUntil: Date | null;
  extraAttempts: number;
  reason: string;
  createdById: string;
  createdAt: Date;

  static fromEntity(override: ExamOverride): ExamOverrideResponseDto {
    return {
      id: override.id,
      examId: override.examId,
      studentId: override.studentId,
      extraSeconds: override.extraSeconds,
      extendedUntil: override.extendedUntil,
      extraAttempts: override.extraAttempts,
      reason: override.reason,
      createdById: override.createdById,
      createdAt: override.createdAt,
    };
  }
}
