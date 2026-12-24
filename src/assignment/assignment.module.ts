import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CompletionModule } from '../completion/completion.module.js';
import { CourseModule } from '../course/course.module.js';
import { EnrollmentModule } from '../enrollment/enrollment.module.js';
import { LessonModule } from '../lesson/lesson.module.js';
import { StorageModule } from '../storage/storage.module.js';
import { AssignmentController } from './assignment.controller.js';
import { AssignmentService } from './assignment.service.js';
import { AssignmentChangeService } from './assignmentChange.service.js';
import { AssignmentRevisionService } from './assignmentRevision.service.js';
import { Assignment } from './entity/assignment.entity.js';
import { AssignmentRevision } from './entity/assignmentRevision.entity.js';
import { AssignmentSubmission } from './entity/assignmentSubmission.entity.js';
import { GradingService } from './grading.service.js';
import { SubmissionController } from './submission.controller.js';
import { SubmissionService } from './submission.service.js';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      Assignment,
      AssignmentSubmission,
      AssignmentRevision,
    ]),
    CourseModule,
    EnrollmentModule,
    LessonModule,
    StorageModule,
    CompletionModule,
  ],
  controllers: [AssignmentController, SubmissionController],
  providers: [
    AssignmentService,
    AssignmentChangeService,
    AssignmentRevisionService,
    SubmissionService,
    GradingService,
  ],
  exports: [AssignmentRevisionService],
})
export class AssignmentModule {}
