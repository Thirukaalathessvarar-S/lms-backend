import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateLmsTables1798041029446 implements MigrationInterface {
  name = 'CreateLmsTables1798041029446';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TYPE "public"."users_role_enum" AS ENUM('super_admin', 'admin', 'teacher', 'student')`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."users_status_enum" AS ENUM('active', 'suspended')`,
    );
    await queryRunner.query(
      `CREATE TABLE "users" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "firstName" character varying(50) NOT NULL, "lastName" character varying(50) NOT NULL, "email" character varying(255) NOT NULL, "passwordHash" character varying(255) NOT NULL, "role" "public"."users_role_enum" NOT NULL DEFAULT 'student', "status" "public"."users_status_enum" NOT NULL DEFAULT 'active', "avatarUrl" character varying, "isEmailVerified" boolean NOT NULL DEFAULT false, "lastLoginAt" TIMESTAMP WITH TIME ZONE, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "deletedAt" TIMESTAMP WITH TIME ZONE, CONSTRAINT "UQ_97672ac88f789774dd47f7c8be3" UNIQUE ("email"), CONSTRAINT "PK_a3ffb1c0c8416b9fc6f907b7433" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."courses_level_enum" AS ENUM('beginner', 'intermediate', 'advanced')`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."courses_status_enum" AS ENUM('draft', 'pending', 'approved', 'rejected', 'changes_requested')`,
    );
    await queryRunner.query(
      `CREATE TABLE "courses" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "title" character varying(120) NOT NULL, "slug" character varying(120) NOT NULL, "description" text NOT NULL, "thumbnailUrl" character varying, "category" character varying(50) NOT NULL, "level" "public"."courses_level_enum" NOT NULL, "price" numeric(10,2) NOT NULL DEFAULT '0', "teacherId" uuid NOT NULL, "status" "public"."courses_status_enum" NOT NULL DEFAULT 'draft', "reviewNote" text, "reviewedById" uuid, "publishedAt" TIMESTAMP WITH TIME ZONE, "ratingAverage" numeric(3,2) NOT NULL DEFAULT '0', "ratingCount" integer NOT NULL DEFAULT '0', "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "deletedAt" TIMESTAMP WITH TIME ZONE, CONSTRAINT "UQ_a3bb2d01cfa0f95bc5e034e1b7a" UNIQUE ("slug"), CONSTRAINT "CHK_05d47a6e45ab1c711347c5f76f" CHECK ("price" >= 0), CONSTRAINT "PK_3f70a487cc718ad8eda4e6d58c9" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."enrollments_status_enum" AS ENUM('active', 'completed', 'expired', 'cancelled')`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."enrollments_type_enum" AS ENUM('free', 'paid')`,
    );
    await queryRunner.query(
      `CREATE TABLE "enrollments" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "studentId" uuid NOT NULL, "courseId" uuid NOT NULL, "status" "public"."enrollments_status_enum" NOT NULL DEFAULT 'active', "type" "public"."enrollments_type_enum" NOT NULL, "progressPercent" integer NOT NULL DEFAULT '0', "enrolledAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "expiresAt" TIMESTAMP WITH TIME ZONE, "lastAccessedAt" TIMESTAMP WITH TIME ZONE, "completedAt" TIMESTAMP WITH TIME ZONE, CONSTRAINT "UQ_1566a16b6323a3e3ade31a02c9b" UNIQUE ("studentId", "courseId"), CONSTRAINT "PK_7c0f752f9fb68bf6ed7367ab00f" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "certificates" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "certificateCode" character varying(64) NOT NULL, "studentId" uuid NOT NULL, "courseId" uuid NOT NULL, "enrollmentId" uuid NOT NULL, "studentName" character varying(101) NOT NULL, "courseTitle" character varying(120) NOT NULL, "teacherName" character varying(101) NOT NULL, "issuedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "revokedAt" TIMESTAMP WITH TIME ZONE, "revokeReason" text, CONSTRAINT "UQ_afe82696f6717ee42446eaa5397" UNIQUE ("certificateCode"), CONSTRAINT "REL_23287b04f9c0072b935a2abd6f" UNIQUE ("enrollmentId"), CONSTRAINT "PK_e4c7e31e2144300bea7d89eb165" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "lessons" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "courseId" uuid NOT NULL, "title" character varying(120) NOT NULL, "order" integer NOT NULL, "videoUrl" character varying NOT NULL, "durationSeconds" integer NOT NULL, "notes" text, "isFreePreview" boolean NOT NULL DEFAULT false, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "deletedAt" TIMESTAMP WITH TIME ZONE, CONSTRAINT "CHK_52795470084492f523ba221ac1" CHECK ("durationSeconds" > 0), CONSTRAINT "PK_9b9a8d455cac672d262d7275730" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_1e75ad7b41d19941a640c47d21" ON "lessons"  ("courseId", "order") WHERE "deletedAt" IS NULL`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."lesson_comments_authorrole_enum" AS ENUM('super_admin', 'admin', 'teacher', 'student')`,
    );
    await queryRunner.query(
      `CREATE TABLE "lesson_comments" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "lessonId" uuid NOT NULL, "authorId" uuid NOT NULL, "parentId" uuid, "body" text NOT NULL, "authorRole" "public"."lesson_comments_authorrole_enum" NOT NULL, "isEdited" boolean NOT NULL DEFAULT false, "isApproved" boolean NOT NULL DEFAULT false, "likesCount" integer NOT NULL DEFAULT '0', "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "deletedAt" TIMESTAMP WITH TIME ZONE, CONSTRAINT "PK_a1c4f2a0bc6e05767dd98f60e2a" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_374731df081b07659a98c59079" ON "lesson_comments"  ("lessonId") `,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_abe586616e669fcd410164cf32" ON "lesson_comments"  ("parentId") `,
    );
    await queryRunner.query(
      `CREATE TABLE "lesson_comment_reactions" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "commentId" uuid NOT NULL, "userId" uuid NOT NULL, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "UQ_f2d0953aa4722648fbad72f2e78" UNIQUE ("commentId", "userId"), CONSTRAINT "PK_2dd3f7ad6e82188506e960342a5" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "lesson_progress" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "studentId" uuid NOT NULL, "lessonId" uuid NOT NULL, "lastPositionSeconds" integer NOT NULL DEFAULT '0', "watchedSeconds" integer NOT NULL DEFAULT '0', "watchedRanges" jsonb NOT NULL DEFAULT '[]', "completedAt" TIMESTAMP WITH TIME ZONE, "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL, CONSTRAINT "UQ_2786d400e741735839c156d5aeb" UNIQUE ("studentId", "lessonId"), CONSTRAINT "PK_e6223ebbc5f8f5fce40e0193de1" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."course_reviews_status_enum" AS ENUM('pending', 'approved', 'rejected')`,
    );
    await queryRunner.query(
      `CREATE TABLE "course_reviews" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "courseId" uuid NOT NULL, "studentId" uuid NOT NULL, "rating" integer NOT NULL, "body" text NOT NULL, "status" "public"."course_reviews_status_enum" NOT NULL DEFAULT 'pending', "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "UQ_90686781b414375b39011d33594" UNIQUE ("studentId", "courseId"), CONSTRAINT "CHK_1af1b13273d5e5344c94140410" CHECK ("rating" BETWEEN 1 AND 5), CONSTRAINT "PK_2dc117d5b688a2040125a09d1f1" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `ALTER TABLE "courses" ADD CONSTRAINT "FK_f921bd9bb6d061b90d386fa3721" FOREIGN KEY ("teacherId") REFERENCES "users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "courses" ADD CONSTRAINT "FK_3a1cea4e00778bf7a84aae57683" FOREIGN KEY ("reviewedById") REFERENCES "users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "enrollments" ADD CONSTRAINT "FK_bf3ba3dfa95e2df7388eb4589fd" FOREIGN KEY ("studentId") REFERENCES "users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "enrollments" ADD CONSTRAINT "FK_60dd0ae4e21002e63a5fdefeec8" FOREIGN KEY ("courseId") REFERENCES "courses"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "certificates" ADD CONSTRAINT "FK_dd01ec6501540780943fe16cf75" FOREIGN KEY ("studentId") REFERENCES "users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "certificates" ADD CONSTRAINT "FK_e50e73bc3bdcfb0eb3d561f1494" FOREIGN KEY ("courseId") REFERENCES "courses"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "certificates" ADD CONSTRAINT "FK_23287b04f9c0072b935a2abd6fc" FOREIGN KEY ("enrollmentId") REFERENCES "enrollments"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "lessons" ADD CONSTRAINT "FK_1a9ff2409a84c76560ae8a92590" FOREIGN KEY ("courseId") REFERENCES "courses"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "lesson_comments" ADD CONSTRAINT "FK_374731df081b07659a98c590793" FOREIGN KEY ("lessonId") REFERENCES "lessons"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "lesson_comments" ADD CONSTRAINT "FK_08d192064394967232e5c9da2cb" FOREIGN KEY ("authorId") REFERENCES "users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "lesson_comments" ADD CONSTRAINT "FK_abe586616e669fcd410164cf325" FOREIGN KEY ("parentId") REFERENCES "lesson_comments"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "lesson_comment_reactions" ADD CONSTRAINT "FK_948f7601972b1ae7fd521e4ef09" FOREIGN KEY ("commentId") REFERENCES "lesson_comments"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "lesson_comment_reactions" ADD CONSTRAINT "FK_fc0f9f626c272ce800c7c63ad35" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "lesson_progress" ADD CONSTRAINT "FK_4acd3150e1ad2b6db8448a89348" FOREIGN KEY ("studentId") REFERENCES "users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "lesson_progress" ADD CONSTRAINT "FK_df13299d2740b302dd44a368df9" FOREIGN KEY ("lessonId") REFERENCES "lessons"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "course_reviews" ADD CONSTRAINT "FK_2e14b15c1658e0b78a86df473d9" FOREIGN KEY ("courseId") REFERENCES "courses"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "course_reviews" ADD CONSTRAINT "FK_d117657b7e1202b5e710bad650b" FOREIGN KEY ("studentId") REFERENCES "users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "course_reviews" DROP CONSTRAINT "FK_d117657b7e1202b5e710bad650b"`,
    );
    await queryRunner.query(
      `ALTER TABLE "course_reviews" DROP CONSTRAINT "FK_2e14b15c1658e0b78a86df473d9"`,
    );
    await queryRunner.query(
      `ALTER TABLE "lesson_progress" DROP CONSTRAINT "FK_df13299d2740b302dd44a368df9"`,
    );
    await queryRunner.query(
      `ALTER TABLE "lesson_progress" DROP CONSTRAINT "FK_4acd3150e1ad2b6db8448a89348"`,
    );
    await queryRunner.query(
      `ALTER TABLE "lesson_comment_reactions" DROP CONSTRAINT "FK_fc0f9f626c272ce800c7c63ad35"`,
    );
    await queryRunner.query(
      `ALTER TABLE "lesson_comment_reactions" DROP CONSTRAINT "FK_948f7601972b1ae7fd521e4ef09"`,
    );
    await queryRunner.query(
      `ALTER TABLE "lesson_comments" DROP CONSTRAINT "FK_abe586616e669fcd410164cf325"`,
    );
    await queryRunner.query(
      `ALTER TABLE "lesson_comments" DROP CONSTRAINT "FK_08d192064394967232e5c9da2cb"`,
    );
    await queryRunner.query(
      `ALTER TABLE "lesson_comments" DROP CONSTRAINT "FK_374731df081b07659a98c590793"`,
    );
    await queryRunner.query(
      `ALTER TABLE "lessons" DROP CONSTRAINT "FK_1a9ff2409a84c76560ae8a92590"`,
    );
    await queryRunner.query(
      `ALTER TABLE "certificates" DROP CONSTRAINT "FK_23287b04f9c0072b935a2abd6fc"`,
    );
    await queryRunner.query(
      `ALTER TABLE "certificates" DROP CONSTRAINT "FK_e50e73bc3bdcfb0eb3d561f1494"`,
    );
    await queryRunner.query(
      `ALTER TABLE "certificates" DROP CONSTRAINT "FK_dd01ec6501540780943fe16cf75"`,
    );
    await queryRunner.query(
      `ALTER TABLE "enrollments" DROP CONSTRAINT "FK_60dd0ae4e21002e63a5fdefeec8"`,
    );
    await queryRunner.query(
      `ALTER TABLE "enrollments" DROP CONSTRAINT "FK_bf3ba3dfa95e2df7388eb4589fd"`,
    );
    await queryRunner.query(
      `ALTER TABLE "courses" DROP CONSTRAINT "FK_3a1cea4e00778bf7a84aae57683"`,
    );
    await queryRunner.query(
      `ALTER TABLE "courses" DROP CONSTRAINT "FK_f921bd9bb6d061b90d386fa3721"`,
    );
    await queryRunner.query(`DROP TABLE "course_reviews"`);
    await queryRunner.query(`DROP TYPE "public"."course_reviews_status_enum"`);
    await queryRunner.query(`DROP TABLE "lesson_progress"`);
    await queryRunner.query(`DROP TABLE "lesson_comment_reactions"`);
    await queryRunner.query(
      `DROP INDEX "public"."IDX_abe586616e669fcd410164cf32"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_374731df081b07659a98c59079"`,
    );
    await queryRunner.query(`DROP TABLE "lesson_comments"`);
    await queryRunner.query(
      `DROP TYPE "public"."lesson_comments_authorrole_enum"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_1e75ad7b41d19941a640c47d21"`,
    );
    await queryRunner.query(`DROP TABLE "lessons"`);
    await queryRunner.query(`DROP TABLE "certificates"`);
    await queryRunner.query(`DROP TABLE "enrollments"`);
    await queryRunner.query(`DROP TYPE "public"."enrollments_type_enum"`);
    await queryRunner.query(`DROP TYPE "public"."enrollments_status_enum"`);
    await queryRunner.query(`DROP TABLE "courses"`);
    await queryRunner.query(`DROP TYPE "public"."courses_status_enum"`);
    await queryRunner.query(`DROP TYPE "public"."courses_level_enum"`);
    await queryRunner.query(`DROP TABLE "users"`);
    await queryRunner.query(`DROP TYPE "public"."users_status_enum"`);
    await queryRunner.query(`DROP TYPE "public"."users_role_enum"`);
  }
}
