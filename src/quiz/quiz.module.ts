import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CompletionModule } from '../completion/completion.module.js';
import { CourseModule } from '../course/course.module.js';
import { LessonModule } from '../lesson/lesson.module.js';
import { QuestionModule } from '../question/question.module.js';
import { AnswerAttempt } from './entity/answerAttempt.entity.js';
import { Quiz } from './entity/quiz.entity.js';
import { QuizAttempt } from './entity/quizAttempt.entity.js';
import { QuizOption } from './entity/quizOption.entity.js';
import { QuizQuestion } from './entity/quizQuestion.entity.js';
import { QuizRevision } from './entity/quizRevision.entity.js';
import { QuizController } from './quiz.controller.js';
import { QuizService } from './quiz.service.js';
import { QuizAttemptService } from './quizAttempt.service.js';
import { QuizReviewController } from './quizReview.controller.js';
import { QuizReviewService } from './quizReview.service.js';
import { QuizRevisionService } from './quizRevision.service.js';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      Quiz,
      QuizQuestion,
      QuizOption,
      QuizAttempt,
      AnswerAttempt,
      QuizRevision,
    ]),
    CourseModule,
    LessonModule,
    QuestionModule,
    CompletionModule,
  ],
  controllers: [QuizController, QuizReviewController],
  providers: [
    QuizService,
    QuizAttemptService,
    QuizReviewService,
    QuizRevisionService,
  ],
  exports: [QuizRevisionService],
})
export class QuizModule {}
