import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CourseModule } from '../course/course.module.js';
import { BatchController } from './batch.controller.js';
import { BatchService } from './batch.service.js';
import { Batch } from './entity/batch.entity.js';
import { BatchStudent } from './entity/batchStudent.entity.js';

@Module({
  imports: [TypeOrmModule.forFeature([Batch, BatchStudent]), CourseModule],
  controllers: [BatchController],
  providers: [BatchService],
  exports: [BatchService],
})
export class BatchModule {}
