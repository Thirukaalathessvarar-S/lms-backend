import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Put,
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
import { DownloadResponseDto } from '../storage/dto/downloadResponse.dto.js';
import { FileQueryDto, fileQuerySchema } from '../storage/dto/fileQuery.dto.js';
import {
  UploadRequestDto,
  uploadRequestSchema,
} from '../storage/dto/uploadRequest.dto.js';
import { UploadResponseDto } from '../storage/dto/uploadResponse.dto.js';
import { ExamAttemptResponseDto } from './dto/examAttemptResponse.dto.js';
import { ExamAttemptSummaryDto } from './dto/examAttemptSummary.dto.js';
import {
  SaveExamAnswerDto,
  saveExamAnswerSchema,
} from './dto/saveExamAnswer.dto.js';
import { ExamAttemptService } from './examAttempt.service.js';
import { ExamResultService } from './examResult.service.js';

@Controller()
export class ExamAttemptController {
  constructor(
    private readonly examAttemptService: ExamAttemptService,
    private readonly examResultService: ExamResultService,
  ) {}

  @ResponseMessage('exam started')
  @Post('exams/:examId/attempts')
  startAttempt(
    @Param('examId', { schema: idSchema }) examId: string,
    @CurrentUser() user: LoggedInUser,
  ): Promise<ExamAttemptSummaryDto> {
    return this.examAttemptService.startAttempt(examId, user);
  }

  @Get('exams/:examId/attempts/mine')
  findMyAttempts(
    @Param('examId', { schema: idSchema }) examId: string,
    @Query({ schema: pageQuerySchema }) pageQuery: PageQueryDto,
    @CurrentUser() user: LoggedInUser,
  ): Promise<PagedResult<ExamAttemptSummaryDto>> {
    return this.examResultService.findMyAttempts(examId, pageQuery, user.id);
  }

  @Roles(Role.Teacher)
  @Get('exams/:examId/attempts')
  findExamAttempts(
    @Param('examId', { schema: idSchema }) examId: string,
    @Query({ schema: pageQuerySchema }) pageQuery: PageQueryDto,
    @CurrentUser() user: LoggedInUser,
  ): Promise<PagedResult<ExamAttemptSummaryDto>> {
    return this.examResultService.findExamAttempts(examId, pageQuery, user);
  }

  @Get('exam-attempts/:attemptId')
  findAttempt(
    @Param('attemptId', { schema: idSchema }) attemptId: string,
    @CurrentUser() user: LoggedInUser,
  ): Promise<ExamAttemptResponseDto> {
    return this.examResultService.findAttempt(attemptId, user);
  }

  @ResponseMessage('answer saved')
  @Put('exam-attempts/:attemptId/answers/:questionId')
  saveAnswer(
    @Param('attemptId', { schema: idSchema }) attemptId: string,
    @Param('questionId', { schema: idSchema }) questionId: string,
    @Body({ schema: saveExamAnswerSchema })
    saveExamAnswerDto: SaveExamAnswerDto,
    @CurrentUser() user: LoggedInUser,
  ): Promise<void> {
    return this.examAttemptService.saveAnswer(
      { attemptId, questionId },
      saveExamAnswerDto.answer,
      user.id,
    );
  }

  @ResponseMessage('upload link created')
  @HttpCode(HttpStatus.OK)
  @Post('exam-attempts/:attemptId/answers/:questionId/uploads')
  createUpload(
    @Param('attemptId', { schema: idSchema }) attemptId: string,
    @Param('questionId', { schema: idSchema }) questionId: string,
    @Body({ schema: uploadRequestSchema }) uploadRequestDto: UploadRequestDto,
    @CurrentUser() user: LoggedInUser,
  ): Promise<UploadResponseDto> {
    return this.examAttemptService.createUpload(
      { attemptId, questionId },
      uploadRequestDto,
      user.id,
    );
  }

  @ResponseMessage('exam submitted')
  @HttpCode(HttpStatus.OK)
  @Post('exam-attempts/:attemptId/submit')
  submitAttempt(
    @Param('attemptId', { schema: idSchema }) attemptId: string,
    @CurrentUser() user: LoggedInUser,
  ): Promise<ExamAttemptSummaryDto> {
    return this.examAttemptService.submitAttempt(attemptId, user.id);
  }

  @Get('exam-answers/:answerId/file')
  createFileDownload(
    @Param('answerId', { schema: idSchema }) answerId: string,
    @Query({ schema: fileQuerySchema }) fileQuery: FileQueryDto,
    @CurrentUser() user: LoggedInUser,
  ): Promise<DownloadResponseDto> {
    return this.examResultService.createFileDownload(
      answerId,
      fileQuery.key,
      user,
    );
  }
}
