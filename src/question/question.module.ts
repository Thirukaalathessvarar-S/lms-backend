import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CourseModule } from '../course/course.module.js';
import { DatasetModule } from '../dataset/dataset.module.js';
import { StorageModule } from '../storage/storage.module.js';
import { PenaltyLog } from './entity/penaltyLog.entity.js';
import { PenaltyService } from './penalty.service.js';
import { QuestionController } from './question.controller.js';
import { QuestionFileService } from './questionFile.service.js';
import { QuestionSetService } from './questionSet.service.js';

// What quizzes and exams have in common
@Module({
  imports: [
    TypeOrmModule.forFeature([PenaltyLog]),
    CourseModule,
    DatasetModule,
    StorageModule,
  ],
  controllers: [QuestionController],
  providers: [QuestionFileService, QuestionSetService, PenaltyService],
  exports: [QuestionFileService, QuestionSetService, PenaltyService],
})
export class QuestionModule {}
