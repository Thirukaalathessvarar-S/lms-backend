import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { Role } from '../common/constants/role.js';
import {
  CurrentUser,
  type LoggedInUser,
} from '../common/decorators/currentUser.decorator.js';
import { ResponseMessage } from '../common/decorators/responseMessage.decorator.js';
import { Roles } from '../common/decorators/roles.decorator.js';
import { PageQueryDto, pageQuerySchema } from '../common/dto/pageQuery.dto.js';
import { idSchema } from '../common/schema/idSchema.js';
import type { PagedResult } from '../common/utils/pagedResult.js';
import { CreateQuizDto, createQuizSchema } from './dto/createQuiz.dto.js';
import { QuizAttemptResponseDto } from './dto/quizAttemptResponse.dto.js';
import { QuizAttemptSummaryDto } from './dto/quizAttemptSummary.dto.js';
import { QuizResponseDto } from './dto/quizResponse.dto.js';
import { SubmitQuizDto, submitQuizSchema } from './dto/submitQuiz.dto.js';
import { UpdateQuizDto, updateQuizSchema } from './dto/updateQuiz.dto.js';
import { QuizService } from './quiz.service.js';
import { QuizAttemptService } from './quizAttempt.service.js';

@Controller()
export class QuizController {
  constructor(
    private readonly quizService: QuizService,
    private readonly quizAttemptService: QuizAttemptService,
  ) {}

  @Get('lessons/:lessonId/quizzes')
  findLessonQuizzes(
    @Param('lessonId', { schema: idSchema }) lessonId: string,
    @CurrentUser() user: LoggedInUser,
  ): Promise<QuizResponseDto[]> {
    return this.quizService.findLessonQuizzes(lessonId, user);
  }

  @Roles(Role.Teacher)
  @ResponseMessage('quiz created')
  @Post('lessons/:lessonId/quizzes')
  createQuiz(
    @Param('lessonId', { schema: idSchema }) lessonId: string,
    @Body({ schema: createQuizSchema }) createQuizDto: CreateQuizDto,
    @CurrentUser() user: LoggedInUser,
  ): Promise<QuizResponseDto> {
    return this.quizService.createQuiz(lessonId, createQuizDto, user);
  }

  @Get('quizzes/:quizId')
  findQuiz(
    @Param('quizId', { schema: idSchema }) quizId: string,
    @CurrentUser() user: LoggedInUser,
  ): Promise<QuizResponseDto> {
    return this.quizService.findQuiz(quizId, user);
  }

  @Roles(Role.Teacher)
  @ResponseMessage('quiz updated')
  @Patch('quizzes/:quizId')
  updateQuiz(
    @Param('quizId', { schema: idSchema }) quizId: string,
    @Body({ schema: updateQuizSchema }) updateQuizDto: UpdateQuizDto,
    @CurrentUser() user: LoggedInUser,
  ): Promise<QuizResponseDto> {
    return this.quizService.updateQuiz(quizId, updateQuizDto, user);
  }

  @Roles(Role.Teacher)
  @ResponseMessage('quiz deleted')
  @Delete('quizzes/:quizId')
  removeQuiz(
    @Param('quizId', { schema: idSchema }) quizId: string,
    @CurrentUser() user: LoggedInUser,
  ): Promise<void> {
    return this.quizService.removeQuiz(quizId, user);
  }

  @ResponseMessage('quiz started')
  @Post('quizzes/:quizId/attempts')
  startAttempt(
    @Param('quizId', { schema: idSchema }) quizId: string,
    @CurrentUser() user: LoggedInUser,
  ): Promise<QuizAttemptResponseDto> {
    return this.quizAttemptService.startAttempt(quizId, user);
  }

  @Get('quizzes/:quizId/attempts/mine')
  findMyAttempts(
    @Param('quizId', { schema: idSchema }) quizId: string,
    @Query({ schema: pageQuerySchema }) pageQuery: PageQueryDto,
    @CurrentUser() user: LoggedInUser,
  ): Promise<PagedResult<QuizAttemptSummaryDto>> {
    return this.quizAttemptService.findMyAttempts(quizId, pageQuery, user.id);
  }

  @Roles(Role.Teacher)
  @Get('quizzes/:quizId/attempts')
  findQuizAttempts(
    @Param('quizId', { schema: idSchema }) quizId: string,
    @Query({ schema: pageQuerySchema }) pageQuery: PageQueryDto,
    @CurrentUser() user: LoggedInUser,
  ): Promise<PagedResult<QuizAttemptSummaryDto>> {
    return this.quizAttemptService.findQuizAttempts(quizId, pageQuery, user);
  }

  @Get('quiz-attempts/:attemptId')
  findAttempt(
    @Param('attemptId', { schema: idSchema }) attemptId: string,
    @CurrentUser() user: LoggedInUser,
  ): Promise<QuizAttemptResponseDto> {
    return this.quizAttemptService.findAttempt(attemptId, user);
  }

  @ResponseMessage('quiz submitted')
  @HttpCode(HttpStatus.OK)
  @Post('quiz-attempts/:attemptId/submit')
  submitAttempt(
    @Param('attemptId', { schema: idSchema }) attemptId: string,
    @Body({ schema: submitQuizSchema }) submitQuizDto: SubmitQuizDto,
    @CurrentUser() user: LoggedInUser,
  ): Promise<QuizAttemptResponseDto> {
    return this.quizAttemptService.submitAttempt(
      attemptId,
      submitQuizDto.answers,
      user.id,
    );
  }
}
