import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Enrollment } from '../enrollment/entity/enrollment.entity.js';
import { CourseController } from './course.controller.js';
import { CourseService } from './course.service.js';
import { CourseRevisionService } from './courseRevision.service.js';
import { Course } from './entity/course.entity.js';
import { CourseRevision } from './entity/courseRevision.entity.js';

@Module({
  imports: [TypeOrmModule.forFeature([Course, CourseRevision, Enrollment])],
  controllers: [CourseController],
  providers: [CourseService, CourseRevisionService],
  exports: [CourseService, CourseRevisionService],
})
export class CourseModule {}
