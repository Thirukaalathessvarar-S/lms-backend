import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { BatchModule } from '../batch/batch.module.js';
import { CompletionModule } from '../completion/completion.module.js';
import { CourseModule } from '../course/course.module.js';
import { EnrollmentModule } from '../enrollment/enrollment.module.js';
import { QuestionModule } from '../question/question.module.js';
import { StorageModule } from '../storage/storage.module.js';
import { Exam } from './entity/exam.entity.js';
import { ExamAnswer } from './entity/examAnswer.entity.js';
import { ExamAttempt } from './entity/examAttempt.entity.js';
import { ExamBatch } from './entity/examBatch.entity.js';
import { ExamOption } from './entity/examOption.entity.js';
import { ExamOverride } from './entity/examOverride.entity.js';
import { ExamQuestion } from './entity/examQuestion.entity.js';
import { ExamRevision } from './entity/examRevision.entity.js';
import { ExamUnlock } from './entity/examUnlock.entity.js';
import { ExamController } from './exam.controller.js';
import { ExamService } from './exam.service.js';
import { ExamAccessController } from './examAccess.controller.js';
import { ExamAccessService } from './examAccess.service.js';
import { ExamAttemptController } from './examAttempt.controller.js';
import { ExamAttemptService } from './examAttempt.service.js';
import { ExamBatchService } from './examBatch.service.js';
import { ExamChangeService } from './examChange.service.js';
import { ExamMarkingService } from './examMarking.service.js';
import { ExamOverrideService } from './examOverride.service.js';
import { ExamPenaltyService } from './examPenalty.service.js';
import { ExamPenaltyQueryService } from './examPenaltyQuery.service.js';
import { ExamPublishService } from './examPublish.service.js';
import { ExamResultService } from './examResult.service.js';
import { ExamReviewController } from './examReview.controller.js';
import { ExamReviewService } from './examReview.service.js';
import { ExamRevisionService } from './examRevision.service.js';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      Exam,
      ExamQuestion,
      ExamOption,
      ExamAttempt,
      ExamAnswer,
      ExamOverride,
      ExamBatch,
      ExamUnlock,
      ExamRevision,
    ]),
    CourseModule,
    EnrollmentModule,
    BatchModule,
    QuestionModule,
    StorageModule,
    CompletionModule,
  ],
  controllers: [
    ExamController,
    ExamAccessController,
    ExamAttemptController,
    ExamReviewController,
  ],
  providers: [
    ExamService,
    ExamChangeService,
    ExamRevisionService,
    ExamAccessService,
    ExamBatchService,
    ExamOverrideService,
    ExamAttemptService,
    ExamMarkingService,
    ExamResultService,
    ExamReviewService,
    ExamPublishService,
    ExamPenaltyService,
    ExamPenaltyQueryService,
  ],
  exports: [ExamRevisionService, ExamAttemptService],
})
export class ExamModule {}
