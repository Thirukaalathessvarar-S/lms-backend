import { Injectable } from '@nestjs/common';
import type { EntityManager } from 'typeorm';
import { ExamAnswer } from './entity/examAnswer.entity.js';

@Injectable()
export class ExamPenaltyQueryService {
  // Returns when each penalised attempt of the student was last penalised,
  // newest first
  async findPenaltyDates(
    student: { studentId: string; courseId: string; examId?: string },
    manager: EntityManager,
  ): Promise<Date[]> {
    const query = manager
      .createQueryBuilder(ExamAnswer, 'answer')
      .select('MAX(answer.penalisedAt)', 'penalisedAt')
      .innerJoin('exam_attempts', 'attempt', 'attempt.id = answer."attemptId"')
      .innerJoin('exams', 'exam', 'exam.id = attempt."examId"')
      .where('answer.penalisedAt IS NOT NULL')
      .andWhere('attempt."studentId" = :studentId', student)
      .andWhere('exam."courseId" = :courseId', student)
      .groupBy('attempt.id')
      .orderBy('MAX(answer.penalisedAt)', 'DESC');
    if (student.examId) {
      query.andWhere('exam.id = :examId', student);
    }
    const rows = await query.getRawMany<{ penalisedAt: Date }>();

    return rows.map((row) => row.penalisedAt);
  }
}
