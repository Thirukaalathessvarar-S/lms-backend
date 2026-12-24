import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AssignmentModule } from '../assignment/assignment.module.js';
import { CompletionModule } from '../completion/completion.module.js';
import { CourseModule } from '../course/course.module.js';
import { CourseRevision } from '../course/entity/courseRevision.entity.js';
import { ExamModule } from '../exam/exam.module.js';
import { LessonModule } from '../lesson/lesson.module.js';
import { QuizModule } from '../quiz/quiz.module.js';
import { RevisionController } from './revision.controller.js';
import { RevisionService } from './revision.service.js';
import { RevisionApprovalService } from './revisionApproval.service.js';

// Brings the changes of all features together, so it sits above them
@Module({
  imports: [
    TypeOrmModule.forFeature([CourseRevision]),
    CourseModule,
    LessonModule,
    QuizModule,
    AssignmentModule,
    ExamModule,
    CompletionModule,
  ],
  controllers: [RevisionController],
  providers: [RevisionService, RevisionApprovalService],
})
export class RevisionModule {}
