import { Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';

// One thing to be reminded of, and everyone who needs the reminder
export type Reminder = {
  itemId: string;
  title: string;
  time: Date;
  userIds: string[];
};

const HOURS_BEFORE_START = 1;
const HOURS_BEFORE_DUE = 24;
const DAYS_BEFORE_CLOSING = 2;
const INACTIVE_AFTER_DAYS = 10;

// The SQL behind the reminders. Each query groups the students per item.
@Injectable()
export class ReminderQueryService {
  constructor(private readonly dataSource: DataSource) {}

  findExamsOpeningSoon(): Promise<Reminder[]> {
    return this.dataSource.query(
      `SELECT exam.id AS "itemId", exam.title, time."opensAt" AS time,
         array_agg(student."studentId") AS "userIds"
       FROM exam_batches time
       JOIN exams exam ON exam.id = time."examId"
       JOIN batch_students student ON student."batchId" = time."batchId"
       JOIN exam_unlocks unlock
         ON unlock."examId" = exam.id
         AND unlock."studentId" = student."studentId"
       WHERE exam."isPublished"
         AND exam.mode = 'batch'
         AND exam."deletedAt" IS NULL
         AND time."opensAt" BETWEEN now() AND now() + $1 * interval '1 hour'
         AND NOT EXISTS (
           SELECT 1 FROM exam_attempts attempt
           WHERE attempt."examId" = exam.id
             AND attempt."studentId" = student."studentId"
             AND attempt.status = 'published'
             AND attempt."isPassed"
         )
       GROUP BY exam.id, time."opensAt"`,
      [HOURS_BEFORE_START],
    );
  }

  findLiveClassesStartingSoon(): Promise<Reminder[]> {
    return this.dataSource.query(
      `SELECT lesson.id AS "itemId", lesson.title, lesson."startsAt" AS time,
         array_agg(enrollment."studentId") AS "userIds"
       FROM lessons lesson
       JOIN enrollments enrollment ON enrollment."courseId" = lesson."courseId"
       WHERE lesson.type = 'live'
         AND lesson."deletedAt" IS NULL
         AND lesson."cancelledAt" IS NULL
         AND lesson."startsAt" BETWEEN now() AND now() + $1 * interval '1 hour'
         AND enrollment.status IN ('active', 'completed')
       GROUP BY lesson.id`,
      [HOURS_BEFORE_START],
    );
  }

  // Leaves out students who cannot open the assignment yet
  findAssignmentsDueSoon(): Promise<Reminder[]> {
    return this.dataSource.query(
      `SELECT assignment.id AS "itemId", assignment.title,
         assignment."dueAt" AS time,
         array_agg(enrollment."studentId") AS "userIds"
       FROM assignments assignment
       JOIN enrollments enrollment
         ON enrollment."courseId" = assignment."courseId"
       WHERE assignment."isPublished"
         AND assignment."deletedAt" IS NULL
         AND assignment."dueAt" BETWEEN now() AND now() + $1 * interval '1 hour'
         AND enrollment.status IN ('active', 'completed')
         AND NOT EXISTS (
           SELECT 1 FROM assignment_submissions submission
           WHERE submission."assignmentId" = assignment.id
             AND submission."studentId" = enrollment."studentId"
             AND submission.status <> 'draft'
         )
         AND NOT EXISTS (
           SELECT 1 FROM lessons lesson
           WHERE lesson.id = assignment."unlockLessonId"
             AND lesson."deletedAt" IS NULL
             AND NOT EXISTS (
               SELECT 1 FROM lesson_progress progress
               WHERE progress."lessonId" = lesson.id
                 AND progress."studentId" = enrollment."studentId"
                 AND progress."completedAt" IS NOT NULL
             )
         )
       GROUP BY assignment.id`,
      [HOURS_BEFORE_DUE],
    );
  }

  findExamsClosingSoon(): Promise<Reminder[]> {
    return this.dataSource.query(
      `WITH windows AS (
         SELECT exam.id, exam.title, unlock."studentId",
           GREATEST(
             unlock."unlockedAt" + exam."windowDays" * interval '1 day',
             (SELECT max(override."extendedUntil")
              FROM exam_overrides override
              WHERE override."examId" = exam.id
                AND override."studentId" = unlock."studentId"
                AND override."removedAt" IS NULL)
           ) AS "closesAt"
         FROM exam_unlocks unlock
         JOIN exams exam ON exam.id = unlock."examId"
         JOIN enrollments enrollment
           ON enrollment."courseId" = exam."courseId"
           AND enrollment."studentId" = unlock."studentId"
         WHERE exam."isPublished"
           AND exam.mode = 'self_paced'
           AND exam."deletedAt" IS NULL
           AND enrollment.status IN ('active', 'completed')
           AND NOT EXISTS (
             SELECT 1 FROM exam_attempts attempt
             WHERE attempt."examId" = exam.id
               AND attempt."studentId" = unlock."studentId"
               AND (attempt."isPassed" OR attempt.status <> 'published')
           )
       )
       SELECT id AS "itemId", title, "closesAt" AS time,
         array_agg("studentId") AS "userIds"
       FROM windows
       WHERE "closesAt" BETWEEN now() AND now() + $1 * interval '1 day'
       GROUP BY id, title, "closesAt"`,
      [DAYS_BEFORE_CLOSING],
    );
  }

  // `time` is when the student was last active. It changes when they come back,
  // so the next quiet period gets its own reminder.
  findInactiveStudents(): Promise<Reminder[]> {
    return this.dataSource.query(
      `SELECT course.id AS "itemId", course.title,
         COALESCE(enrollment."lastAccessedAt", enrollment."enrolledAt") AS time,
         array_agg(enrollment."studentId") AS "userIds"
       FROM enrollments enrollment
       JOIN courses course ON course.id = enrollment."courseId"
       WHERE enrollment.status = 'active'
         AND course."deletedAt" IS NULL
         AND COALESCE(enrollment."lastAccessedAt", enrollment."enrolledAt")
           < now() - $1 * interval '1 day'
       GROUP BY course.id,
         COALESCE(enrollment."lastAccessedAt", enrollment."enrolledAt")`,
      [INACTIVE_AFTER_DAYS],
    );
  }

  // Courses with a live class that has ended but is not counted for everyone
  async findCourseIdsToUpdate(): Promise<string[]> {
    const rows: { courseId: string }[] = await this.dataSource.query(
      `SELECT DISTINCT lesson."courseId"
       FROM lessons lesson
       JOIN enrollments enrollment ON enrollment."courseId" = lesson."courseId"
       WHERE lesson.type = 'live'
         AND lesson."deletedAt" IS NULL
         AND lesson."cancelledAt" IS NULL
         AND lesson."startsAt"
           + lesson."durationMinutes" * interval '1 minute' <= now()
         AND enrollment.status IN ('active', 'completed')
         AND NOT EXISTS (
           SELECT 1 FROM lesson_progress progress
           WHERE progress."lessonId" = lesson.id
             AND progress."studentId" = enrollment."studentId"
             AND progress."videoFinishedAt" IS NOT NULL
         )`,
    );

    return rows.map((row) => row.courseId);
  }
}
