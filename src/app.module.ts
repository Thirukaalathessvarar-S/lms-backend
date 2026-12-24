import { Module, StandardSchemaValidationPipe } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { APP_GUARD, APP_INTERCEPTOR, APP_PIPE } from '@nestjs/core';
import { createObserveModule } from '@nestjs/observe';
import { EventEmitterModule } from '@nestjs/event-emitter';
import { ThrottlerModule } from '@nestjs/throttler';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AssignmentModule } from './assignment/assignment.module.js';
import { AuthModule } from './auth/auth.module.js';
import { BatchModule } from './batch/batch.module.js';
import { CertificateModule } from './certificate/certificate.module.js';
import { ENV_FILE } from './common/constants/envFile.js';
import { JwtAuthGuard } from './common/guards/jwt-auth.guard.js';
import { RolesGuard } from './common/guards/roles.guard.js';
import { ResponseInterceptor } from './common/interceptors/response.interceptor.js';
import { RateLimitGuard } from './common/rateLimit/rateLimit.guard.js';
import { rateLimitOptions } from './common/rateLimit/rateLimitOptions.js';
import { TransactionModule } from './common/transaction/transaction.module.js';
import { CourseModule } from './course/course.module.js';
import { EnrollmentModule } from './enrollment/enrollment.module.js';
import { ExamModule } from './exam/exam.module.js';
import { HealthModule } from './health/health.module.js';
import { JobModule } from './job/job.module.js';
import { LessonModule } from './lesson/lesson.module.js';
import { NotificationModule } from './notification/notification.module.js';
import { PublicModule } from './public/public.module.js';
import { QuizModule } from './quiz/quiz.module.js';
import { ReviewModule } from './review/review.module.js';
import { RevisionModule } from './revision/revision.module.js';
import { UserModule } from './user/user.module.js';

export const { ObserveModule, ObserveInstrument } = createObserveModule();

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, envFilePath: ENV_FILE }),
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => ({
        type: 'postgres',
        url: configService.getOrThrow<string>('DATABASE_URL'),
        autoLoadEntities: true,
        synchronize: false,
      }),
    }),
    // Distributed tracing, auto-correlated logs, request/job metrics, error
    // telemetry, alarms, and more — out of the box. Sign up at https://observe.nestjs.com,
    // then run `npx @nestjs/observe link` to write your key pair into .env.
    ObserveModule.forRoot({
      appKey: process.env.OBSERVE_APP_KEY ?? 'YOUR_APP_KEY',
      appSecret: process.env.OBSERVE_APP_SECRET ?? 'YOUR_APP_SECRET',
      serviceId: 'lms-backend',
    }),
    // Event names have dots, and the notification listener catches all of them
    EventEmitterModule.forRoot({ wildcard: true }),
    ThrottlerModule.forRoot(rateLimitOptions),
    HealthModule,
    TransactionModule,
    AuthModule,
    UserModule,
    CourseModule,
    PublicModule,
    LessonModule,
    EnrollmentModule,
    ReviewModule,
    BatchModule,
    QuizModule,
    AssignmentModule,
    ExamModule,
    RevisionModule,
    NotificationModule,
    JobModule,
    CertificateModule,
  ],
  providers: [
    { provide: APP_PIPE, useClass: StandardSchemaValidationPipe },
    { provide: APP_INTERCEPTOR, useClass: ResponseInterceptor },
    // The order matters: the other two need the user the JWT guard finds
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: RateLimitGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
  ],
})
export class AppModule {}
