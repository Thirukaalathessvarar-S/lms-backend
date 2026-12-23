import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CourseModule } from '../course/course.module.js';
import { EnrollmentModule } from '../enrollment/enrollment.module.js';
import { Lesson } from './entity/lesson.entity.js';
import { LessonComment } from './entity/lessonComment.entity.js';
import { LessonCommentReaction } from './entity/lessonCommentReaction.entity.js';
import { LessonProgress } from './entity/lessonProgress.entity.js';
import { LessonController } from './lesson.controller.js';
import { LessonService } from './lesson.service.js';
import { LessonAccessService } from './lessonAccess.service.js';
import { LessonCommentController } from './lessonComment.controller.js';
import { LessonCommentService } from './lessonComment.service.js';
import { LessonProgressService } from './lessonProgress.service.js';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      Lesson,
      LessonProgress,
      LessonComment,
      LessonCommentReaction,
    ]),
    CourseModule,
    EnrollmentModule,
  ],
  controllers: [LessonController, LessonCommentController],
  providers: [
    LessonService,
    LessonAccessService,
    LessonProgressService,
    LessonCommentService,
  ],
})
export class LessonModule {}
