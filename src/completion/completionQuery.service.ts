import { Injectable } from '@nestjs/common';
import type { EntityManager } from 'typeorm';

type StudentCount = { studentId: string; count: number };

export type UnlockedExam = { examId: string; studentId: string; title: string };

// The SQL behind `CompletionService`. Each query handles many students at once,
// because one change to a course can affect all of them.
@Injectable()
export class CompletionQueryService {
  // Marks lessons as completed when the video was watched (or the live class
  // has ended) and every required quiz is passed
  async completeLessons(
    courseId: string,
    studentIds: string[],
    manager: EntityManager,
  ): Promise<void> {
    await this.finishEndedLiveClasses(courseId, studentIds, manager);
    await manager.query(
      `UPDATE lesson_progress progress
       SET "completedAt" = now()
       FROM lessons lesson
       WHERE lesson.id = progress."lessonId"
         AND lesson."courseId" = $1
         AND progress."studentId" = ANY($2)
         AND progress."completedAt" IS NULL
         AND progress."heldCompletedAt" IS NULL
         AND progress."videoFinishedAt" IS NOT NULL
         AND NOT EXISTS (
           SELECT 1 FROM quizzes quiz
           WHERE quiz."lessonId" = lesson.id
             AND quiz."isRequired"
             AND quiz."deletedAt" IS NULL
             AND NOT EXISTS (
               SELECT 1 FROM quiz_attempts attempt
               WHERE attempt."quizId" = quiz.id
                 AND attempt."studentId" = progress."studentId"
                 AND attempt."isPassed"
             )
         )`,
      [courseId, studentIds],
    );
    await this.restoreHeldLessons(courseId, studentIds, manager);
  }

  async countLessons(
    courseId: string,
    manager: EntityManager,
  ): Promise<number> {
    const [row]: { count: number }[] = await manager.query(
      `SELECT count(*)::int AS count
       FROM lessons
       WHERE "courseId" = $1 AND "deletedAt" IS NULL AND "cancelledAt" IS NULL`,
      [courseId],
    );

    return row.count;
  }

  countCompletedLessons(
    courseId: string,
    studentIds: string[],
    manager: EntityManager,
  ): Promise<Map<string, number>> {
    return this.countByStudent(
      `SELECT progress."studentId", count(*)::int AS count
       FROM lesson_progress progress
       JOIN lessons lesson ON lesson.id = progress."lessonId"
       WHERE lesson."courseId" = $1
         AND lesson."deletedAt" IS NULL
         AND lesson."cancelledAt" IS NULL
         AND progress."completedAt" IS NOT NULL
         AND progress."studentId" = ANY($2)
       GROUP BY progress."studentId"`,
      [courseId, studentIds],
      manager,
    );
  }

  countPassedAssignments(
    courseId: string,
    studentIds: string[],
    manager: EntityManager,
  ): Promise<Map<string, number>> {
    return this.countByStudent(
      `SELECT submission."studentId", count(*)::int AS count
       FROM assignment_submissions submission
       JOIN assignments assignment ON assignment.id = submission."assignmentId"
       WHERE assignment."courseId" = $1
         AND assignment."deletedAt" IS NULL
         AND assignment."isPublished"
         AND assignment."isRequired"
         AND submission.status = 'returned'
         AND submission.marks >= assignment."passMarks"
         AND submission."studentId" = ANY($2)
       GROUP BY submission."studentId"`,
      [courseId, studentIds],
      manager,
    );
  }

  countPassedExams(
    courseId: string,
    studentIds: string[],
    manager: EntityManager,
  ): Promise<Map<string, number>> {
    return this.countByStudent(
      `SELECT attempt."studentId", count(DISTINCT exam.id)::int AS count
       FROM exam_attempts attempt
       JOIN exams exam ON exam.id = attempt."examId"
       WHERE exam."courseId" = $1
         AND exam."deletedAt" IS NULL
         AND exam."isPublished"
         AND exam."isMandatory"
         AND attempt.status = 'published'
         AND attempt."isPassed"
         AND attempt."studentId" = ANY($2)
       GROUP BY attempt."studentId"`,
      [courseId, studentIds],
      manager,
    );
  }

  // Students whose penalty still stands in the way of a completion they had
  async findBlockedStudentIds(
    courseId: string,
    studentIds: string[],
    manager: EntityManager,
  ): Promise<Set<string>> {
    const rows: { studentId: string }[] = await manager.query(
      `SELECT progress."studentId"
       FROM lesson_progress progress
       JOIN lessons lesson ON lesson.id = progress."lessonId"
       WHERE lesson."courseId" = $1
         AND lesson."deletedAt" IS NULL
         AND progress."heldCompletedAt" IS NOT NULL
         AND progress."studentId" = ANY($2)
       UNION
       SELECT penalised."studentId"
       FROM exam_attempts penalised
       JOIN exams exam ON exam.id = penalised."examId"
       JOIN exam_answers answer ON answer."attemptId" = penalised.id
       WHERE exam."courseId" = $1
         AND exam."deletedAt" IS NULL
         AND exam."isPublished"
         AND exam."isMandatory"
         AND answer."penalisedAt" IS NOT NULL
         AND penalised."studentId" = ANY($2)
         AND NOT EXISTS (
           SELECT 1 FROM exam_attempts passed
           WHERE passed."examId" = exam.id
             AND passed."studentId" = penalised."studentId"
             AND passed.status = 'published'
             AND passed."isPassed"
         )`,
      [courseId, studentIds],
    );

    return new Set(rows.map((row) => row.studentId));
  }

  // Returns only the exams that were still locked
  async unlockExams(
    courseId: string,
    studentIds: string[],
    manager: EntityManager,
  ): Promise<UnlockedExam[]> {
    return manager.query(
      `WITH unlocked AS (
         INSERT INTO exam_unlocks ("examId", "studentId")
         SELECT exam.id, student.id
         FROM exams exam
         CROSS JOIN unnest($2::uuid[]) AS student(id)
         WHERE exam."courseId" = $1
           AND exam."isPublished"
           AND exam."deletedAt" IS NULL
         ON CONFLICT ("examId", "studentId") DO NOTHING
         RETURNING "examId", "studentId"
       )
       SELECT unlocked."examId", unlocked."studentId", exam.title
       FROM unlocked
       JOIN exams exam ON exam.id = unlocked."examId"`,
      [courseId, studentIds],
    );
  }

  private async finishEndedLiveClasses(
    courseId: string,
    studentIds: string[],
    manager: EntityManager,
  ): Promise<void> {
    await manager.query(
      `INSERT INTO lesson_progress
         ("lessonId", "studentId", "videoFinishedAt", "updatedAt")
       SELECT lesson.id, student.id, now(), now()
       FROM lessons lesson
       CROSS JOIN unnest($2::uuid[]) AS student(id)
       WHERE lesson."courseId" = $1
         AND lesson.type = 'live'
         AND lesson."deletedAt" IS NULL
         AND lesson."cancelledAt" IS NULL
         AND lesson."startsAt"
           + lesson."durationMinutes" * interval '1 minute' <= now()
       ON CONFLICT ("studentId", "lessonId") DO UPDATE
       SET "videoFinishedAt" =
         COALESCE(lesson_progress."videoFinishedAt", now())`,
      [courseId, studentIds],
    );
  }

  // A lesson that lost its completion to a penalty gets it back once no
  // penalised quiz is left without a passed attempt
  private async restoreHeldLessons(
    courseId: string,
    studentIds: string[],
    manager: EntityManager,
  ): Promise<void> {
    await manager.query(
      `UPDATE lesson_progress progress
       SET "completedAt" = progress."heldCompletedAt", "heldCompletedAt" = NULL
       FROM lessons lesson
       WHERE lesson.id = progress."lessonId"
         AND lesson."courseId" = $1
         AND progress."studentId" = ANY($2)
         AND progress."heldCompletedAt" IS NOT NULL
         AND NOT EXISTS (
           SELECT 1 FROM quizzes quiz
           JOIN quiz_attempts penalised ON penalised."quizId" = quiz.id
           JOIN answer_attempts answer ON answer."attemptId" = penalised.id
           WHERE quiz."lessonId" = lesson.id
             AND quiz."isRequired"
             AND quiz."deletedAt" IS NULL
             AND penalised."studentId" = progress."studentId"
             AND answer."penalisedAt" IS NOT NULL
             AND NOT EXISTS (
               SELECT 1 FROM quiz_attempts passed
               WHERE passed."quizId" = quiz.id
                 AND passed."studentId" = progress."studentId"
                 AND passed."isPassed"
             )
         )`,
      [courseId, studentIds],
    );
  }

  private async countByStudent(
    sql: string,
    parameters: unknown[],
    manager: EntityManager,
  ): Promise<Map<string, number>> {
    const rows: StudentCount[] = await manager.query(sql, parameters);

    return new Map(rows.map((row) => [row.studentId, row.count]));
  }
}
