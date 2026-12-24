import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { BatchModule } from '../batch/batch.module.js';
import { CompletionModule } from '../completion/completion.module.js';
import { CourseModule } from '../course/course.module.js';
import { UserModule } from '../user/user.module.js';
import { EnrollmentController } from './enrollment.controller.js';
import { EnrollmentService } from './enrollment.service.js';
import { Enrollment } from './entity/enrollment.entity.js';

@Module({
  imports: [
    TypeOrmModule.forFeature([Enrollment]),
    CourseModule,
    BatchModule,
    CompletionModule,
    UserModule,
  ],
  controllers: [EnrollmentController],
  providers: [EnrollmentService],
  exports: [EnrollmentService],
})
export class EnrollmentModule {}
