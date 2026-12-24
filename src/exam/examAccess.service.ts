import { Injectable } from '@nestjs/common';
import { type EntityManager, In } from 'typeorm';
import { BatchStudent } from '../batch/entity/batchStudent.entity.js';
import { Exam, ExamMode } from './entity/exam.entity.js';
import { ExamBatch } from './entity/examBatch.entity.js';
import { ExamOverride } from './entity/examOverride.entity.js';
import { ExamUnlock } from './entity/examUnlock.entity.js';

const MILLISECONDS_PER_DAY = 24 * 60 * 60 * 1000;

export type ExamAccess = {
  isUnlocked: boolean;
  // Both are empty when the exam does not open for the student: it is still
  // locked, or their batch was not chosen
  opensAt: Date | null;
  closesAt: Date | null;
  extraSeconds: number;
  extraAttempts: number;
};

// Works out when an exam is open for one student, with all their overrides
@Injectable()
export class ExamAccessService {
  async findAccess(
    exam: Exam,
    studentId: string,
    manager: EntityManager,
  ): Promise<ExamAccess> {
    const accessByExam = await this.findAccessByExam(
      [exam],
      studentId,
      manager,
    );

    return accessByExam[0];
  }

  // Returns the access in the same order as the exams
  async findAccessByExam(
    exams: Exam[],
    studentId: string,
    manager: EntityManager,
  ): Promise<ExamAccess[]> {
    const examId = In(exams.map((exam) => exam.id));
    const unlocks = await manager.findBy(ExamUnlock, { examId, studentId });
    const overrides = await manager.findBy(ExamOverride, { examId, studentId });
    const batchStudents = await manager.findBy(BatchStudent, { studentId });
    const examBatches = await manager.findBy(ExamBatch, {
      examId,
      batchId: In(batchStudents.map((batchStudent) => batchStudent.batchId)),
    });

    return exams.map((exam) =>
      this.createAccess(exam, {
        unlock: unlocks.find((unlock) => unlock.examId === exam.id),
        examBatch: examBatches.find(({ examId: id }) => id === exam.id),
        overrides: overrides.filter((override) => override.examId === exam.id),
      }),
    );
  }

  private createAccess(
    exam: Exam,
    found: {
      unlock: ExamUnlock | undefined;
      examBatch: ExamBatch | undefined;
      overrides: ExamOverride[];
    },
  ): ExamAccess {
    const { unlock, examBatch, overrides } = found;
    const window =
      exam.mode === ExamMode.Batch
        ? this.findBatchWindow(examBatch)
        : this.findSelfPacedWindow(exam, unlock);

    return {
      isUnlocked: unlock !== undefined,
      opensAt: window?.opensAt ?? null,
      closesAt: window ? this.extend(window.closesAt, overrides) : null,
      extraSeconds: this.sum(overrides.map(({ extraSeconds }) => extraSeconds)),
      extraAttempts: this.sum(
        overrides.map(({ extraAttempts }) => extraAttempts),
      ),
    };
  }

  private findBatchWindow(
    examBatch: ExamBatch | undefined,
  ): { opensAt: Date; closesAt: Date } | null {
    return examBatch
      ? { opensAt: examBatch.opensAt, closesAt: examBatch.closesAt }
      : null;
  }

  private findSelfPacedWindow(
    exam: Exam,
    unlock: ExamUnlock | undefined,
  ): { opensAt: Date; closesAt: Date } | null {
    if (!unlock) {
      return null;
    }

    const windowMilliseconds = (exam.windowDays ?? 0) * MILLISECONDS_PER_DAY;
    const closesAt = new Date(unlock.unlockedAt.getTime() + windowMilliseconds);

    return { opensAt: unlock.unlockedAt, closesAt };
  }

  // An override can only give more time, never less
  private extend(closesAt: Date, overrides: ExamOverride[]): Date {
    const closingTimes = overrides.map(
      (override) => override.extendedUntil?.getTime() ?? 0,
    );

    return new Date(Math.max(closesAt.getTime(), ...closingTimes));
  }

  private sum(numbers: number[]): number {
    return numbers.reduce((total, value) => total + value, 0);
  }
}
