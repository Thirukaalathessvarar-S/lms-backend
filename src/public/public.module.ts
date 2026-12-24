import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Course } from '../course/entity/course.entity.js';
import { Lesson } from '../lesson/entity/lesson.entity.js';
import { CourseReview } from '../review/entity/courseReview.entity.js';
import { PublicCourseController } from './publicCourse.controller.js';
import { PublicCourseService } from './publicCourse.service.js';

@Module({
  imports: [TypeOrmModule.forFeature([Course, Lesson, CourseReview])],
  controllers: [PublicCourseController],
  providers: [PublicCourseService],
})
export class PublicModule {}
