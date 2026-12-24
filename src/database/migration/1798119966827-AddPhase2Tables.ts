import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddPhase2Tables1798119966827 implements MigrationInterface {
  name = 'AddPhase2Tables1798119966827';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "assignments" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "courseId" uuid NOT NULL, "lessonId" uuid, "unlockLessonId" uuid, "title" character varying(120) NOT NULL, "instructions" text NOT NULL, "dueAt" TIMESTAMP WITH TIME ZONE NOT NULL, "cutOffAt" TIMESTAMP WITH TIME ZONE, "isPublished" boolean NOT NULL DEFAULT false, "isRequired" boolean NOT NULL DEFAULT false, "maxMarks" integer NOT NULL, "passMarks" integer NOT NULL, "allowsText" boolean NOT NULL DEFAULT true, "allowsFiles" boolean NOT NULL DEFAULT false, "allowedFileTypes" jsonb NOT NULL DEFAULT '[]', "maxFileSizeBytes" integer NOT NULL, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "deletedAt" TIMESTAMP WITH TIME ZONE, CONSTRAINT "CHK_5484f514916099eff2944445af" CHECK ("cutOffAt" IS NULL OR "cutOffAt" >= "dueAt"), CONSTRAINT "CHK_37510c53dedf145b251b1ba967" CHECK ("passMarks" <= "maxMarks"), CONSTRAINT "PK_c54ca359535e0012b04dcbd80ee" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_9e5684667ea189ade0fc79fa4f" ON "assignments"  ("courseId") `,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."course_revisions_level_enum" AS ENUM('beginner', 'intermediate', 'advanced')`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."course_revisions_status_enum" AS ENUM('draft', 'pending', 'rejected', 'changes_requested', 'approved')`,
    );
    await queryRunner.query(
      `CREATE TABLE "course_revisions" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "courseId" uuid NOT NULL, "title" character varying(120), "description" text, "thumbnailUrl" character varying, "category" character varying(50), "level" "public"."course_revisions_level_enum", "price" numeric(10,2), "status" "public"."course_revisions_status_enum" NOT NULL DEFAULT 'draft', "reviewNote" text, "reviewedById" uuid, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "CHK_55c81a02b4dbf36d912001e65b" CHECK ("price" >= 0), CONSTRAINT "PK_1efa3d727acf43e8772832bc056" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_28af68607e6efc0c5934ad95f3" ON "course_revisions"  ("courseId") WHERE "status" <> 'approved'`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."assignment_revisions_action_enum" AS ENUM('save', 'delete', 'restore')`,
    );
    await queryRunner.query(
      `CREATE TABLE "assignment_revisions" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "revisionId" uuid NOT NULL, "content" jsonb NOT NULL DEFAULT '{}', "action" "public"."assignment_revisions_action_enum" NOT NULL DEFAULT 'save', "assignmentId" uuid, CONSTRAINT "PK_4e4a43ddf281265919b12cbc693" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."assignment_submissions_status_enum" AS ENUM('draft', 'submitted', 'graded', 'returned')`,
    );
    await queryRunner.query(
      `CREATE TABLE "assignment_submissions" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "assignmentId" uuid NOT NULL, "studentId" uuid NOT NULL, "textAnswer" text, "files" jsonb NOT NULL DEFAULT '[]', "status" "public"."assignment_submissions_status_enum" NOT NULL DEFAULT 'draft', "submittedAt" TIMESTAMP WITH TIME ZONE, "isLate" boolean NOT NULL DEFAULT false, "marks" integer, "feedback" text, "gradedById" uuid, "gradedAt" TIMESTAMP WITH TIME ZONE, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "deletedAt" TIMESTAMP WITH TIME ZONE, CONSTRAINT "UQ_c17179196aed45391b9c43bc7af" UNIQUE ("assignmentId", "studentId"), CONSTRAINT "PK_0caedc49d0357bedac05ca5a806" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "batches" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "courseId" uuid NOT NULL, "name" character varying(80) NOT NULL, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "deletedAt" TIMESTAMP WITH TIME ZONE, CONSTRAINT "PK_55e7ff646e969b61d37eea5be7a" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_3e3e2f7d8586fb9cc2d3c030b1" ON "batches"  ("courseId") `,
    );
    await queryRunner.query(
      `CREATE TABLE "batch_students" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "batchId" uuid NOT NULL, "courseId" uuid NOT NULL, "studentId" uuid NOT NULL, CONSTRAINT "UQ_dc74c7af13df4d81193148bfefc" UNIQUE ("courseId", "studentId"), CONSTRAINT "PK_4c63c5aa32ab663e3b5f2891959" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_181e4047174e8b024c80284603" ON "batch_students"  ("batchId") `,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."exams_mode_enum" AS ENUM('self_paced', 'batch')`,
    );
    await queryRunner.query(
      `CREATE TABLE "exams" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "courseId" uuid NOT NULL, "title" character varying(120) NOT NULL, "instructions" text NOT NULL, "isPublished" boolean NOT NULL DEFAULT false, "isMandatory" boolean NOT NULL DEFAULT false, "mode" "public"."exams_mode_enum" NOT NULL DEFAULT 'self_paced', "windowDays" integer, "timeLimitSeconds" integer NOT NULL, "questionCount" integer NOT NULL, "passPercent" integer NOT NULL, "maxAttempts" integer NOT NULL, "retryWaitHours" integer NOT NULL DEFAULT '0', "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "deletedAt" TIMESTAMP WITH TIME ZONE, CONSTRAINT "CHK_78bd0ab6b26c40e0ec9a8795bf" CHECK ("passPercent" BETWEEN 1 AND 100), CONSTRAINT "PK_b43159ee3efa440952794b4f53e" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_3dcd9199b8cd801383e623c3d1" ON "exams"  ("courseId") `,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."exam_attempts_status_enum" AS ENUM('in_progress', 'submitted', 'graded', 'published')`,
    );
    await queryRunner.query(
      `CREATE TABLE "exam_attempts" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "examId" uuid NOT NULL, "studentId" uuid NOT NULL, "status" "public"."exam_attempts_status_enum" NOT NULL DEFAULT 'in_progress', "pickedOrder" jsonb NOT NULL, "passPercent" integer NOT NULL, "startedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "deadlineAt" TIMESTAMP WITH TIME ZONE NOT NULL, "submittedAt" TIMESTAMP WITH TIME ZONE, "scorePercent" numeric(5,2), "isPassed" boolean NOT NULL DEFAULT false, "publishedById" uuid, "publishedAt" TIMESTAMP WITH TIME ZONE, CONSTRAINT "PK_4eb6c7775e0a9c178ef7f4826f9" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_5e414f339492d9a43d1b907e30" ON "exam_attempts"  ("studentId", "examId") WHERE "status" = 'in_progress'`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_03012a4712d0e06ad64e1002b5" ON "exam_attempts"  ("examId", "studentId") `,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."exam_questions_type_enum" AS ENUM('single', 'multiple', 'true_false', 'fill_blank', 'matching', 'ordering', 'hotspot', 'code', 'essay', 'file_upload')`,
    );
    await queryRunner.query(
      `CREATE TABLE "exam_questions" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "position" integer NOT NULL, "body" text NOT NULL, "type" "public"."exam_questions_type_enum" NOT NULL, "settings" jsonb NOT NULL DEFAULT '{}', "explanation" text, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "deletedAt" TIMESTAMP WITH TIME ZONE, "examId" uuid NOT NULL, "marks" numeric(6,2) NOT NULL, CONSTRAINT "PK_a214d47c7964cb6356f413dc73c" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_ecf1b78afe040b8995707914c4" ON "exam_questions"  ("examId") `,
    );
    await queryRunner.query(
      `CREATE TABLE "exam_answers" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "attemptId" uuid NOT NULL, "questionId" uuid NOT NULL, "answer" jsonb, "points" numeric(12,6), "isFlagged" boolean NOT NULL DEFAULT false, "suggestedPenaltyPoints" numeric(12,6), "suggestedReason" text, "suggestedById" uuid, "penaltyPoints" numeric(12,6), "penaltyReason" text, "penalisedById" uuid, "penalisedAt" TIMESTAMP WITH TIME ZONE, "feedback" text, "rerunPassed" boolean, "rerunAt" TIMESTAMP WITH TIME ZONE, "reviewedById" uuid, "reviewedAt" TIMESTAMP WITH TIME ZONE, CONSTRAINT "UQ_51f43697e9a74cc6cb01b45110a" UNIQUE ("attemptId", "questionId"), CONSTRAINT "PK_2ca06e23a36696bfff1c960beca" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "exam_batches" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "examId" uuid NOT NULL, "batchId" uuid NOT NULL, "opensAt" TIMESTAMP WITH TIME ZONE NOT NULL, "closesAt" TIMESTAMP WITH TIME ZONE NOT NULL, CONSTRAINT "UQ_74d250760eced3d63b84ed103e9" UNIQUE ("examId", "batchId"), CONSTRAINT "CHK_7978bf32cb5bd33ca1e0cf7df5" CHECK ("closesAt" > "opensAt"), CONSTRAINT "PK_a64113b166d2a3eb2a8717cfc5b" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "exam_options" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "questionId" uuid NOT NULL, "position" integer NOT NULL, "body" text NOT NULL, "isCorrect" boolean NOT NULL, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "deletedAt" TIMESTAMP WITH TIME ZONE, CONSTRAINT "PK_b7633e5b155735f9169ee2e44f1" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_b0f25a8539563faa1a29d4be97" ON "exam_options"  ("questionId") `,
    );
    await queryRunner.query(
      `CREATE TABLE "exam_overrides" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "examId" uuid NOT NULL, "studentId" uuid NOT NULL, "extraSeconds" integer NOT NULL DEFAULT '0', "extendedUntil" TIMESTAMP WITH TIME ZONE, "extraAttempts" integer NOT NULL DEFAULT '0', "reason" text NOT NULL, "createdById" uuid NOT NULL, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "removedAt" TIMESTAMP WITH TIME ZONE, CONSTRAINT "PK_3f2a2843b2d2cc8a61d81ad4026" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_75c35330973f42c2f5fe0b0663" ON "exam_overrides"  ("examId", "studentId") `,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."exam_revisions_action_enum" AS ENUM('save', 'delete', 'restore')`,
    );
    await queryRunner.query(
      `CREATE TABLE "exam_revisions" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "revisionId" uuid NOT NULL, "content" jsonb NOT NULL DEFAULT '{}', "action" "public"."exam_revisions_action_enum" NOT NULL DEFAULT 'save', "examId" uuid, CONSTRAINT "PK_1f22777b064f4add86323deab1a" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "exam_unlocks" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "examId" uuid NOT NULL, "studentId" uuid NOT NULL, "unlockedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "UQ_ef97d866b3db7a3bfbd5443989d" UNIQUE ("examId", "studentId"), CONSTRAINT "PK_fedab6d2059944ca222c0ba4267" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."lesson_revisions_action_enum" AS ENUM('save', 'delete', 'restore')`,
    );
    await queryRunner.query(
      `CREATE TABLE "lesson_revisions" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "revisionId" uuid NOT NULL, "content" jsonb NOT NULL DEFAULT '{}', "action" "public"."lesson_revisions_action_enum" NOT NULL DEFAULT 'save', "lessonId" uuid, CONSTRAINT "PK_f6e441bf352c2aadadb0597a62a" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."notifications_emailstatus_enum" AS ENUM('none', 'pending', 'sent', 'failed')`,
    );
    await queryRunner.query(
      `CREATE TABLE "notifications" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "userId" uuid NOT NULL, "event" character varying(60) NOT NULL, "title" character varying(200) NOT NULL, "body" text NOT NULL, "link" character varying(200) NOT NULL, "readAt" TIMESTAMP WITH TIME ZONE, "emailStatus" "public"."notifications_emailstatus_enum" NOT NULL DEFAULT 'none', "emailAttempts" integer NOT NULL DEFAULT '0', "reminderKey" character varying(200), "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "UQ_afe59272d0f5d7feefe757db9da" UNIQUE ("userId", "reminderKey"), CONSTRAINT "PK_6a72c3c0f683f6462415e653c3a" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_e8b7080245958247ddc0e99f85" ON "notifications"  ("createdAt") WHERE "emailStatus" = 'pending'`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_21e65af2f4f242d4c85a92aff4" ON "notifications"  ("userId", "createdAt") `,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."penalty_logs_source_enum" AS ENUM('quiz', 'exam')`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."penalty_logs_action_enum" AS ENUM('applied', 'changed', 'removed')`,
    );
    await queryRunner.query(
      `CREATE TABLE "penalty_logs" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "source" "public"."penalty_logs_source_enum" NOT NULL, "answerId" uuid NOT NULL, "studentId" uuid NOT NULL, "action" "public"."penalty_logs_action_enum" NOT NULL, "penaltyPoints" numeric(12,6), "reason" text, "changedById" uuid NOT NULL, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_7a6d905f2d61ed519b9ae08d5e3" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_4db35983269aebabfa59171cdb" ON "penalty_logs"  ("answerId") `,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."quizzes_type_enum" AS ENUM('normal', 'practice')`,
    );
    await queryRunner.query(
      `CREATE TABLE "quizzes" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "lessonId" uuid NOT NULL, "title" character varying(120) NOT NULL, "type" "public"."quizzes_type_enum" NOT NULL DEFAULT 'normal', "timeLimitSeconds" integer, "passPercent" integer NOT NULL, "isRequired" boolean NOT NULL DEFAULT false, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "deletedAt" TIMESTAMP WITH TIME ZONE, CONSTRAINT "CHK_d1b1cbc7367843d752a1fec0d6" CHECK ("passPercent" BETWEEN 1 AND 100), CONSTRAINT "PK_b24f0f7662cf6b3a0e7dba0a1b4" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_eba9ff0775c843581aab6916b3" ON "quizzes"  ("lessonId") `,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."quiz_attempts_status_enum" AS ENUM('in_progress', 'submitted')`,
    );
    await queryRunner.query(
      `CREATE TABLE "quiz_attempts" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "quizId" uuid NOT NULL, "studentId" uuid NOT NULL, "status" "public"."quiz_attempts_status_enum" NOT NULL DEFAULT 'in_progress', "shuffledOrder" jsonb NOT NULL, "passPercent" integer NOT NULL, "scorePercent" numeric(5,2), "isPassed" boolean NOT NULL DEFAULT false, "startedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "submittedAt" TIMESTAMP WITH TIME ZONE, CONSTRAINT "PK_a84a93fb092359516dc5b325b90" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_8cbe2cda5667d8485cb309d2ae" ON "quiz_attempts"  ("studentId", "quizId") WHERE "status" = 'in_progress'`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_dde71ecc3653c031a60a97f1e9" ON "quiz_attempts"  ("quizId", "studentId") `,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."quiz_questions_type_enum" AS ENUM('single', 'multiple', 'true_false', 'fill_blank', 'matching', 'ordering', 'hotspot', 'code', 'essay', 'file_upload')`,
    );
    await queryRunner.query(
      `CREATE TABLE "quiz_questions" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "position" integer NOT NULL, "body" text NOT NULL, "type" "public"."quiz_questions_type_enum" NOT NULL, "settings" jsonb NOT NULL DEFAULT '{}', "explanation" text, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "deletedAt" TIMESTAMP WITH TIME ZONE, "quizId" uuid NOT NULL, CONSTRAINT "PK_ec0447fd30d9f5c182e7653bfd3" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_8889ccc5a40989ea308a588870" ON "quiz_questions"  ("quizId") `,
    );
    await queryRunner.query(
      `CREATE TABLE "answer_attempts" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "attemptId" uuid NOT NULL, "questionId" uuid NOT NULL, "answer" jsonb, "points" numeric(12,6), "isFlagged" boolean NOT NULL DEFAULT false, "suggestedPenaltyPoints" numeric(12,6), "suggestedReason" text, "suggestedById" uuid, "penaltyPoints" numeric(12,6), "penaltyReason" text, "penalisedById" uuid, "penalisedAt" TIMESTAMP WITH TIME ZONE, CONSTRAINT "UQ_c2424abdb616b2e762b09855c4c" UNIQUE ("attemptId", "questionId"), CONSTRAINT "PK_ff0ead6255f8ed6ba7ae799d1d4" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "quiz_options" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "questionId" uuid NOT NULL, "position" integer NOT NULL, "body" text NOT NULL, "isCorrect" boolean NOT NULL, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "deletedAt" TIMESTAMP WITH TIME ZONE, CONSTRAINT "PK_9c59607f100085ab17f0f138926" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_912dd301518a846947070f73a3" ON "quiz_options"  ("questionId") `,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."quiz_revisions_action_enum" AS ENUM('save', 'delete', 'restore')`,
    );
    await queryRunner.query(
      `CREATE TABLE "quiz_revisions" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "revisionId" uuid NOT NULL, "content" jsonb NOT NULL DEFAULT '{}', "action" "public"."quiz_revisions_action_enum" NOT NULL DEFAULT 'save', "quizId" uuid, CONSTRAINT "PK_c9defed37b092e8382453fea7f6" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."lessons_type_enum" AS ENUM('video', 'live')`,
    );
    await queryRunner.query(
      `ALTER TABLE "lessons" ADD "type" "public"."lessons_type_enum" NOT NULL DEFAULT 'video'`,
    );
    await queryRunner.query(
      `ALTER TABLE "lessons" ADD "meetingUrl" character varying`,
    );
    await queryRunner.query(
      `ALTER TABLE "lessons" ADD "startsAt" TIMESTAMP WITH TIME ZONE`,
    );
    await queryRunner.query(
      `ALTER TABLE "lessons" ADD "durationMinutes" integer`,
    );
    await queryRunner.query(
      `ALTER TABLE "lessons" ADD "recordingUrl" character varying`,
    );
    await queryRunner.query(
      `ALTER TABLE "lessons" ADD "cancelledAt" TIMESTAMP WITH TIME ZONE`,
    );
    await queryRunner.query(
      `ALTER TABLE "enrollments" ADD "heldCompletedAt" TIMESTAMP WITH TIME ZONE`,
    );
    await queryRunner.query(
      `ALTER TABLE "certificates" ADD "revokedByPenalty" boolean NOT NULL DEFAULT false`,
    );
    await queryRunner.query(
      `ALTER TABLE "lesson_progress" ADD "videoFinishedAt" TIMESTAMP WITH TIME ZONE`,
    );
    await queryRunner.query(
      `ALTER TABLE "lesson_progress" ADD "heldCompletedAt" TIMESTAMP WITH TIME ZONE`,
    );
    // Lessons that were already completed count as watched to the end
    await queryRunner.query(
      `UPDATE "lesson_progress" SET "videoFinishedAt" = "completedAt" WHERE "completedAt" IS NOT NULL`,
    );
    await queryRunner.query(
      `ALTER TABLE "courses" DROP CONSTRAINT "UQ_a3bb2d01cfa0f95bc5e034e1b7a"`,
    );
    await queryRunner.query(
      `ALTER TYPE "public"."courses_status_enum" ADD VALUE 'unpublished'`,
    );
    await queryRunner.query(
      `ALTER TABLE "lessons" ALTER COLUMN "videoUrl" DROP NOT NULL`,
    );
    await queryRunner.query(
      `ALTER TABLE "lessons" ALTER COLUMN "durationSeconds" DROP NOT NULL`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_96c4e82e40a24d1cacea841877" ON "courses"  ("slug") WHERE "deletedAt" IS NULL`,
    );
    await queryRunner.query(`ALTER TABLE "lessons" ADD CONSTRAINT "CHK_9680f43ad263c1d859e9c9ed90" CHECK (("type" = 'video' AND "videoUrl" IS NOT NULL AND "durationSeconds" IS NOT NULL)
  OR ("type" = 'live' AND "meetingUrl" IS NOT NULL AND "startsAt" IS NOT NULL AND "durationMinutes" IS NOT NULL))`);
    await queryRunner.query(
      `ALTER TABLE "assignments" ADD CONSTRAINT "FK_9e5684667ea189ade0fc79fa4f1" FOREIGN KEY ("courseId") REFERENCES "courses"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "assignments" ADD CONSTRAINT "FK_75f8ba2131ceaaa14e5b72a4498" FOREIGN KEY ("lessonId") REFERENCES "lessons"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "assignments" ADD CONSTRAINT "FK_d65ac5ff1db2e7b14a2a32ad139" FOREIGN KEY ("unlockLessonId") REFERENCES "lessons"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "course_revisions" ADD CONSTRAINT "FK_4b66f9ef4b80af6920740b9407a" FOREIGN KEY ("courseId") REFERENCES "courses"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "course_revisions" ADD CONSTRAINT "FK_cc43407cd44573c642ca6c6d404" FOREIGN KEY ("reviewedById") REFERENCES "users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "assignment_revisions" ADD CONSTRAINT "FK_ab6e6692f7381707eb60001df16" FOREIGN KEY ("revisionId") REFERENCES "course_revisions"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "assignment_revisions" ADD CONSTRAINT "FK_b492b4035d033d6ad5159b570d4" FOREIGN KEY ("assignmentId") REFERENCES "assignments"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "assignment_submissions" ADD CONSTRAINT "FK_6e8a68594fde52f61876a40489c" FOREIGN KEY ("assignmentId") REFERENCES "assignments"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "assignment_submissions" ADD CONSTRAINT "FK_dfb5017c979e0e8e47659b0da24" FOREIGN KEY ("studentId") REFERENCES "users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "assignment_submissions" ADD CONSTRAINT "FK_4b8cbe54f70dfc59a42f1b95f4e" FOREIGN KEY ("gradedById") REFERENCES "users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "batches" ADD CONSTRAINT "FK_3e3e2f7d8586fb9cc2d3c030b18" FOREIGN KEY ("courseId") REFERENCES "courses"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "batch_students" ADD CONSTRAINT "FK_181e4047174e8b024c802846038" FOREIGN KEY ("batchId") REFERENCES "batches"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "batch_students" ADD CONSTRAINT "FK_cbe627992232ec18c996fd8976d" FOREIGN KEY ("studentId") REFERENCES "users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "exams" ADD CONSTRAINT "FK_3dcd9199b8cd801383e623c3d11" FOREIGN KEY ("courseId") REFERENCES "courses"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "exam_attempts" ADD CONSTRAINT "FK_4eb0dd11d0191d842a8331e91d0" FOREIGN KEY ("examId") REFERENCES "exams"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "exam_attempts" ADD CONSTRAINT "FK_b3cfd8fad204570a1d448846892" FOREIGN KEY ("studentId") REFERENCES "users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "exam_attempts" ADD CONSTRAINT "FK_eedae662ce61523617681a5abc6" FOREIGN KEY ("publishedById") REFERENCES "users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "exam_questions" ADD CONSTRAINT "FK_ecf1b78afe040b8995707914c49" FOREIGN KEY ("examId") REFERENCES "exams"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "exam_answers" ADD CONSTRAINT "FK_74b22ed89b4c905624645338cf7" FOREIGN KEY ("suggestedById") REFERENCES "users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "exam_answers" ADD CONSTRAINT "FK_bf14c1e928e4c57c7d465f0d2f0" FOREIGN KEY ("penalisedById") REFERENCES "users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "exam_answers" ADD CONSTRAINT "FK_2f8db11d7ee8149e075cdc74256" FOREIGN KEY ("attemptId") REFERENCES "exam_attempts"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "exam_answers" ADD CONSTRAINT "FK_3e8f14c44917b7c2c37e0dcc030" FOREIGN KEY ("questionId") REFERENCES "exam_questions"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "exam_answers" ADD CONSTRAINT "FK_a0246f095a56c913d15d43259ff" FOREIGN KEY ("reviewedById") REFERENCES "users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "exam_batches" ADD CONSTRAINT "FK_3e99a4973992def61986fd6f2c2" FOREIGN KEY ("examId") REFERENCES "exams"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "exam_batches" ADD CONSTRAINT "FK_69a516c1f6cecd143cc67d2f2e2" FOREIGN KEY ("batchId") REFERENCES "batches"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "exam_options" ADD CONSTRAINT "FK_b0f25a8539563faa1a29d4be970" FOREIGN KEY ("questionId") REFERENCES "exam_questions"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "exam_overrides" ADD CONSTRAINT "FK_c971607d99dc445c593f733043b" FOREIGN KEY ("examId") REFERENCES "exams"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "exam_overrides" ADD CONSTRAINT "FK_6b19e5406dca977233a3d0f5671" FOREIGN KEY ("studentId") REFERENCES "users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "exam_overrides" ADD CONSTRAINT "FK_4118d1c4c4a5245b991c4aa338b" FOREIGN KEY ("createdById") REFERENCES "users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "exam_revisions" ADD CONSTRAINT "FK_82140c1186d2183083437d9da1e" FOREIGN KEY ("revisionId") REFERENCES "course_revisions"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "exam_revisions" ADD CONSTRAINT "FK_0e67aa3013fdf2b8d52687fbe9d" FOREIGN KEY ("examId") REFERENCES "exams"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "exam_unlocks" ADD CONSTRAINT "FK_38a332f015af3f5114471069bc4" FOREIGN KEY ("examId") REFERENCES "exams"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "exam_unlocks" ADD CONSTRAINT "FK_5941353aa1fa3ae955ff59ad972" FOREIGN KEY ("studentId") REFERENCES "users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "lesson_revisions" ADD CONSTRAINT "FK_4425e12c9847d2e6c1024515f18" FOREIGN KEY ("revisionId") REFERENCES "course_revisions"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "lesson_revisions" ADD CONSTRAINT "FK_e3604ee7182ae6b04b1ae9fc7c1" FOREIGN KEY ("lessonId") REFERENCES "lessons"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "notifications" ADD CONSTRAINT "FK_692a909ee0fa9383e7859f9b406" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "penalty_logs" ADD CONSTRAINT "FK_eb1dec20f6593a486fe0a7de60d" FOREIGN KEY ("studentId") REFERENCES "users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "penalty_logs" ADD CONSTRAINT "FK_1e00e44b370fb7de4dbcf047edc" FOREIGN KEY ("changedById") REFERENCES "users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "quizzes" ADD CONSTRAINT "FK_eba9ff0775c843581aab6916b32" FOREIGN KEY ("lessonId") REFERENCES "lessons"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "quiz_attempts" ADD CONSTRAINT "FK_23f2bbe9288b221b1b377372782" FOREIGN KEY ("quizId") REFERENCES "quizzes"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "quiz_attempts" ADD CONSTRAINT "FK_30ae16bcedd2b2663686edfc7a8" FOREIGN KEY ("studentId") REFERENCES "users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "quiz_questions" ADD CONSTRAINT "FK_8889ccc5a40989ea308a588870e" FOREIGN KEY ("quizId") REFERENCES "quizzes"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "answer_attempts" ADD CONSTRAINT "FK_871a20de664ed63c410ea3d86c4" FOREIGN KEY ("suggestedById") REFERENCES "users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "answer_attempts" ADD CONSTRAINT "FK_7af8a364fa23d2856fc96106052" FOREIGN KEY ("penalisedById") REFERENCES "users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "answer_attempts" ADD CONSTRAINT "FK_23c34239cdad3e1a3fe09e79eb8" FOREIGN KEY ("attemptId") REFERENCES "quiz_attempts"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "answer_attempts" ADD CONSTRAINT "FK_7cc4242099760b0f52575d79ca0" FOREIGN KEY ("questionId") REFERENCES "quiz_questions"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "quiz_options" ADD CONSTRAINT "FK_912dd301518a846947070f73a31" FOREIGN KEY ("questionId") REFERENCES "quiz_questions"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "quiz_revisions" ADD CONSTRAINT "FK_d4712ce9d7ab34560dd779a2d21" FOREIGN KEY ("revisionId") REFERENCES "course_revisions"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "quiz_revisions" ADD CONSTRAINT "FK_2fa63f43da54ae98e6d2d4747f6" FOREIGN KEY ("quizId") REFERENCES "quizzes"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "quiz_revisions" DROP CONSTRAINT "FK_2fa63f43da54ae98e6d2d4747f6"`,
    );
    await queryRunner.query(
      `ALTER TABLE "quiz_revisions" DROP CONSTRAINT "FK_d4712ce9d7ab34560dd779a2d21"`,
    );
    await queryRunner.query(
      `ALTER TABLE "quiz_options" DROP CONSTRAINT "FK_912dd301518a846947070f73a31"`,
    );
    await queryRunner.query(
      `ALTER TABLE "answer_attempts" DROP CONSTRAINT "FK_7cc4242099760b0f52575d79ca0"`,
    );
    await queryRunner.query(
      `ALTER TABLE "answer_attempts" DROP CONSTRAINT "FK_23c34239cdad3e1a3fe09e79eb8"`,
    );
    await queryRunner.query(
      `ALTER TABLE "answer_attempts" DROP CONSTRAINT "FK_7af8a364fa23d2856fc96106052"`,
    );
    await queryRunner.query(
      `ALTER TABLE "answer_attempts" DROP CONSTRAINT "FK_871a20de664ed63c410ea3d86c4"`,
    );
    await queryRunner.query(
      `ALTER TABLE "quiz_questions" DROP CONSTRAINT "FK_8889ccc5a40989ea308a588870e"`,
    );
    await queryRunner.query(
      `ALTER TABLE "quiz_attempts" DROP CONSTRAINT "FK_30ae16bcedd2b2663686edfc7a8"`,
    );
    await queryRunner.query(
      `ALTER TABLE "quiz_attempts" DROP CONSTRAINT "FK_23f2bbe9288b221b1b377372782"`,
    );
    await queryRunner.query(
      `ALTER TABLE "quizzes" DROP CONSTRAINT "FK_eba9ff0775c843581aab6916b32"`,
    );
    await queryRunner.query(
      `ALTER TABLE "penalty_logs" DROP CONSTRAINT "FK_1e00e44b370fb7de4dbcf047edc"`,
    );
    await queryRunner.query(
      `ALTER TABLE "penalty_logs" DROP CONSTRAINT "FK_eb1dec20f6593a486fe0a7de60d"`,
    );
    await queryRunner.query(
      `ALTER TABLE "notifications" DROP CONSTRAINT "FK_692a909ee0fa9383e7859f9b406"`,
    );
    await queryRunner.query(
      `ALTER TABLE "lesson_revisions" DROP CONSTRAINT "FK_e3604ee7182ae6b04b1ae9fc7c1"`,
    );
    await queryRunner.query(
      `ALTER TABLE "lesson_revisions" DROP CONSTRAINT "FK_4425e12c9847d2e6c1024515f18"`,
    );
    await queryRunner.query(
      `ALTER TABLE "exam_unlocks" DROP CONSTRAINT "FK_5941353aa1fa3ae955ff59ad972"`,
    );
    await queryRunner.query(
      `ALTER TABLE "exam_unlocks" DROP CONSTRAINT "FK_38a332f015af3f5114471069bc4"`,
    );
    await queryRunner.query(
      `ALTER TABLE "exam_revisions" DROP CONSTRAINT "FK_0e67aa3013fdf2b8d52687fbe9d"`,
    );
    await queryRunner.query(
      `ALTER TABLE "exam_revisions" DROP CONSTRAINT "FK_82140c1186d2183083437d9da1e"`,
    );
    await queryRunner.query(
      `ALTER TABLE "exam_overrides" DROP CONSTRAINT "FK_4118d1c4c4a5245b991c4aa338b"`,
    );
    await queryRunner.query(
      `ALTER TABLE "exam_overrides" DROP CONSTRAINT "FK_6b19e5406dca977233a3d0f5671"`,
    );
    await queryRunner.query(
      `ALTER TABLE "exam_overrides" DROP CONSTRAINT "FK_c971607d99dc445c593f733043b"`,
    );
    await queryRunner.query(
      `ALTER TABLE "exam_options" DROP CONSTRAINT "FK_b0f25a8539563faa1a29d4be970"`,
    );
    await queryRunner.query(
      `ALTER TABLE "exam_batches" DROP CONSTRAINT "FK_69a516c1f6cecd143cc67d2f2e2"`,
    );
    await queryRunner.query(
      `ALTER TABLE "exam_batches" DROP CONSTRAINT "FK_3e99a4973992def61986fd6f2c2"`,
    );
    await queryRunner.query(
      `ALTER TABLE "exam_answers" DROP CONSTRAINT "FK_a0246f095a56c913d15d43259ff"`,
    );
    await queryRunner.query(
      `ALTER TABLE "exam_answers" DROP CONSTRAINT "FK_3e8f14c44917b7c2c37e0dcc030"`,
    );
    await queryRunner.query(
      `ALTER TABLE "exam_answers" DROP CONSTRAINT "FK_2f8db11d7ee8149e075cdc74256"`,
    );
    await queryRunner.query(
      `ALTER TABLE "exam_answers" DROP CONSTRAINT "FK_bf14c1e928e4c57c7d465f0d2f0"`,
    );
    await queryRunner.query(
      `ALTER TABLE "exam_answers" DROP CONSTRAINT "FK_74b22ed89b4c905624645338cf7"`,
    );
    await queryRunner.query(
      `ALTER TABLE "exam_questions" DROP CONSTRAINT "FK_ecf1b78afe040b8995707914c49"`,
    );
    await queryRunner.query(
      `ALTER TABLE "exam_attempts" DROP CONSTRAINT "FK_eedae662ce61523617681a5abc6"`,
    );
    await queryRunner.query(
      `ALTER TABLE "exam_attempts" DROP CONSTRAINT "FK_b3cfd8fad204570a1d448846892"`,
    );
    await queryRunner.query(
      `ALTER TABLE "exam_attempts" DROP CONSTRAINT "FK_4eb0dd11d0191d842a8331e91d0"`,
    );
    await queryRunner.query(
      `ALTER TABLE "exams" DROP CONSTRAINT "FK_3dcd9199b8cd801383e623c3d11"`,
    );
    await queryRunner.query(
      `ALTER TABLE "batch_students" DROP CONSTRAINT "FK_cbe627992232ec18c996fd8976d"`,
    );
    await queryRunner.query(
      `ALTER TABLE "batch_students" DROP CONSTRAINT "FK_181e4047174e8b024c802846038"`,
    );
    await queryRunner.query(
      `ALTER TABLE "batches" DROP CONSTRAINT "FK_3e3e2f7d8586fb9cc2d3c030b18"`,
    );
    await queryRunner.query(
      `ALTER TABLE "assignment_submissions" DROP CONSTRAINT "FK_4b8cbe54f70dfc59a42f1b95f4e"`,
    );
    await queryRunner.query(
      `ALTER TABLE "assignment_submissions" DROP CONSTRAINT "FK_dfb5017c979e0e8e47659b0da24"`,
    );
    await queryRunner.query(
      `ALTER TABLE "assignment_submissions" DROP CONSTRAINT "FK_6e8a68594fde52f61876a40489c"`,
    );
    await queryRunner.query(
      `ALTER TABLE "assignment_revisions" DROP CONSTRAINT "FK_b492b4035d033d6ad5159b570d4"`,
    );
    await queryRunner.query(
      `ALTER TABLE "assignment_revisions" DROP CONSTRAINT "FK_ab6e6692f7381707eb60001df16"`,
    );
    await queryRunner.query(
      `ALTER TABLE "course_revisions" DROP CONSTRAINT "FK_cc43407cd44573c642ca6c6d404"`,
    );
    await queryRunner.query(
      `ALTER TABLE "course_revisions" DROP CONSTRAINT "FK_4b66f9ef4b80af6920740b9407a"`,
    );
    await queryRunner.query(
      `ALTER TABLE "assignments" DROP CONSTRAINT "FK_d65ac5ff1db2e7b14a2a32ad139"`,
    );
    await queryRunner.query(
      `ALTER TABLE "assignments" DROP CONSTRAINT "FK_75f8ba2131ceaaa14e5b72a4498"`,
    );
    await queryRunner.query(
      `ALTER TABLE "assignments" DROP CONSTRAINT "FK_9e5684667ea189ade0fc79fa4f1"`,
    );
    await queryRunner.query(
      `ALTER TABLE "lessons" DROP CONSTRAINT "CHK_9680f43ad263c1d859e9c9ed90"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_96c4e82e40a24d1cacea841877"`,
    );
    await queryRunner.query(
      `ALTER TABLE "lessons" ALTER COLUMN "durationSeconds" SET NOT NULL`,
    );
    await queryRunner.query(
      `ALTER TABLE "lessons" ALTER COLUMN "videoUrl" SET NOT NULL`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."courses_status_enum_old" AS ENUM('draft', 'pending', 'approved', 'rejected', 'changes_requested')`,
    );
    // The default has the new type, so it has to go before the column changes
    await queryRunner.query(
      `ALTER TABLE "courses" ALTER COLUMN "status" DROP DEFAULT`,
    );
    await queryRunner.query(
      `ALTER TABLE "courses" ALTER COLUMN "status" TYPE "public"."courses_status_enum_old" USING "status"::"text"::"public"."courses_status_enum_old"`,
    );
    await queryRunner.query(`DROP TYPE "public"."courses_status_enum"`);
    await queryRunner.query(
      `ALTER TYPE "public"."courses_status_enum_old" RENAME TO "courses_status_enum"`,
    );
    await queryRunner.query(
      `ALTER TABLE "courses" ALTER COLUMN "status" SET DEFAULT 'draft'`,
    );
    await queryRunner.query(
      `ALTER TABLE "courses" ADD CONSTRAINT "UQ_a3bb2d01cfa0f95bc5e034e1b7a" UNIQUE ("slug")`,
    );
    await queryRunner.query(
      `ALTER TABLE "lesson_progress" DROP COLUMN "heldCompletedAt"`,
    );
    await queryRunner.query(
      `ALTER TABLE "lesson_progress" DROP COLUMN "videoFinishedAt"`,
    );
    await queryRunner.query(
      `ALTER TABLE "certificates" DROP COLUMN "revokedByPenalty"`,
    );
    await queryRunner.query(
      `ALTER TABLE "enrollments" DROP COLUMN "heldCompletedAt"`,
    );
    await queryRunner.query(`ALTER TABLE "lessons" DROP COLUMN "cancelledAt"`);
    await queryRunner.query(`ALTER TABLE "lessons" DROP COLUMN "recordingUrl"`);
    await queryRunner.query(
      `ALTER TABLE "lessons" DROP COLUMN "durationMinutes"`,
    );
    await queryRunner.query(`ALTER TABLE "lessons" DROP COLUMN "startsAt"`);
    await queryRunner.query(`ALTER TABLE "lessons" DROP COLUMN "meetingUrl"`);
    await queryRunner.query(`ALTER TABLE "lessons" DROP COLUMN "type"`);
    await queryRunner.query(`DROP TYPE "public"."lessons_type_enum"`);
    await queryRunner.query(`DROP TABLE "quiz_revisions"`);
    await queryRunner.query(`DROP TYPE "public"."quiz_revisions_action_enum"`);
    await queryRunner.query(
      `DROP INDEX "public"."IDX_912dd301518a846947070f73a3"`,
    );
    await queryRunner.query(`DROP TABLE "quiz_options"`);
    await queryRunner.query(`DROP TABLE "answer_attempts"`);
    await queryRunner.query(
      `DROP INDEX "public"."IDX_8889ccc5a40989ea308a588870"`,
    );
    await queryRunner.query(`DROP TABLE "quiz_questions"`);
    await queryRunner.query(`DROP TYPE "public"."quiz_questions_type_enum"`);
    await queryRunner.query(
      `DROP INDEX "public"."IDX_dde71ecc3653c031a60a97f1e9"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_8cbe2cda5667d8485cb309d2ae"`,
    );
    await queryRunner.query(`DROP TABLE "quiz_attempts"`);
    await queryRunner.query(`DROP TYPE "public"."quiz_attempts_status_enum"`);
    await queryRunner.query(
      `DROP INDEX "public"."IDX_eba9ff0775c843581aab6916b3"`,
    );
    await queryRunner.query(`DROP TABLE "quizzes"`);
    await queryRunner.query(`DROP TYPE "public"."quizzes_type_enum"`);
    await queryRunner.query(
      `DROP INDEX "public"."IDX_4db35983269aebabfa59171cdb"`,
    );
    await queryRunner.query(`DROP TABLE "penalty_logs"`);
    await queryRunner.query(`DROP TYPE "public"."penalty_logs_action_enum"`);
    await queryRunner.query(`DROP TYPE "public"."penalty_logs_source_enum"`);
    await queryRunner.query(
      `DROP INDEX "public"."IDX_21e65af2f4f242d4c85a92aff4"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_e8b7080245958247ddc0e99f85"`,
    );
    await queryRunner.query(`DROP TABLE "notifications"`);
    await queryRunner.query(
      `DROP TYPE "public"."notifications_emailstatus_enum"`,
    );
    await queryRunner.query(`DROP TABLE "lesson_revisions"`);
    await queryRunner.query(
      `DROP TYPE "public"."lesson_revisions_action_enum"`,
    );
    await queryRunner.query(`DROP TABLE "exam_unlocks"`);
    await queryRunner.query(`DROP TABLE "exam_revisions"`);
    await queryRunner.query(`DROP TYPE "public"."exam_revisions_action_enum"`);
    await queryRunner.query(
      `DROP INDEX "public"."IDX_75c35330973f42c2f5fe0b0663"`,
    );
    await queryRunner.query(`DROP TABLE "exam_overrides"`);
    await queryRunner.query(
      `DROP INDEX "public"."IDX_b0f25a8539563faa1a29d4be97"`,
    );
    await queryRunner.query(`DROP TABLE "exam_options"`);
    await queryRunner.query(`DROP TABLE "exam_batches"`);
    await queryRunner.query(`DROP TABLE "exam_answers"`);
    await queryRunner.query(
      `DROP INDEX "public"."IDX_ecf1b78afe040b8995707914c4"`,
    );
    await queryRunner.query(`DROP TABLE "exam_questions"`);
    await queryRunner.query(`DROP TYPE "public"."exam_questions_type_enum"`);
    await queryRunner.query(
      `DROP INDEX "public"."IDX_03012a4712d0e06ad64e1002b5"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_5e414f339492d9a43d1b907e30"`,
    );
    await queryRunner.query(`DROP TABLE "exam_attempts"`);
    await queryRunner.query(`DROP TYPE "public"."exam_attempts_status_enum"`);
    await queryRunner.query(
      `DROP INDEX "public"."IDX_3dcd9199b8cd801383e623c3d1"`,
    );
    await queryRunner.query(`DROP TABLE "exams"`);
    await queryRunner.query(`DROP TYPE "public"."exams_mode_enum"`);
    await queryRunner.query(
      `DROP INDEX "public"."IDX_181e4047174e8b024c80284603"`,
    );
    await queryRunner.query(`DROP TABLE "batch_students"`);
    await queryRunner.query(
      `DROP INDEX "public"."IDX_3e3e2f7d8586fb9cc2d3c030b1"`,
    );
    await queryRunner.query(`DROP TABLE "batches"`);
    await queryRunner.query(`DROP TABLE "assignment_submissions"`);
    await queryRunner.query(
      `DROP TYPE "public"."assignment_submissions_status_enum"`,
    );
    await queryRunner.query(`DROP TABLE "assignment_revisions"`);
    await queryRunner.query(
      `DROP TYPE "public"."assignment_revisions_action_enum"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_28af68607e6efc0c5934ad95f3"`,
    );
    await queryRunner.query(`DROP TABLE "course_revisions"`);
    await queryRunner.query(
      `DROP TYPE "public"."course_revisions_status_enum"`,
    );
    await queryRunner.query(`DROP TYPE "public"."course_revisions_level_enum"`);
    await queryRunner.query(
      `DROP INDEX "public"."IDX_9e5684667ea189ade0fc79fa4f"`,
    );
    await queryRunner.query(`DROP TABLE "assignments"`);
  }
}
