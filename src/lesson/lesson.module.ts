import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CompletionModule } from '../completion/completion.module.js';
import { CourseModule } from '../course/course.module.js';
import { EnrollmentModule } from '../enrollment/enrollment.module.js';
import { Lesson } from './entity/lesson.entity.js';
import { LessonComment } from './entity/lessonComment.entity.js';
import { LessonCommentReaction } from './entity/lessonCommentReaction.entity.js';
import { LessonProgress } from './entity/lessonProgress.entity.js';
import { LessonRevision } from './entity/lessonRevision.entity.js';
import { LessonController } from './lesson.controller.js';
import { LessonService } from './lesson.service.js';
import { LessonAccessService } from './lessonAccess.service.js';
import { LessonCommentController } from './lessonComment.controller.js';
import { LessonCommentService } from './lessonComment.service.js';
import { LessonProgressService } from './lessonProgress.service.js';
import { LessonRevisionService } from './lessonRevision.service.js';
import { LiveClassController } from './liveClass.controller.js';
import { LiveClassService } from './liveClass.service.js';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      Lesson,
      LessonProgress,
      LessonRevision,
      LessonComment,
      LessonCommentReaction,
    ]),
    CourseModule,
    EnrollmentModule,
    CompletionModule,
  ],
  controllers: [LessonController, LiveClassController, LessonCommentController],
  providers: [
    LessonService,
    LessonAccessService,
    LessonProgressService,
    LessonCommentService,
    LessonRevisionService,
    LiveClassService,
  ],
  exports: [LessonService, LessonAccessService, LessonRevisionService],
})
export class LessonModule {}
