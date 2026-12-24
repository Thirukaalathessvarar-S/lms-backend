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
import { idSchema } from '../common/schema/idSchema.js';
import {
  CodeAnswerQueryDto,
  codeAnswerQuerySchema,
} from '../question/dto/codeAnswerQuery.dto.js';
import { FlagDto, flagSchema } from '../question/dto/flag.dto.js';
import { PenaltyDto, penaltySchema } from '../question/dto/penalty.dto.js';
import { PenaltyLogResponseDto } from '../question/dto/penaltyLogResponse.dto.js';
import { ExamReviewAnswerDto } from './dto/examReviewAnswer.dto.js';
import {
  MarkExamAnswerDto,
  markExamAnswerSchema,
} from './dto/markExamAnswer.dto.js';
import { PublishResultDto } from './dto/publishResult.dto.js';
import { RerunDto, rerunSchema } from './dto/rerun.dto.js';
import { ExamPenaltyService } from './examPenalty.service.js';
import { ExamPublishService } from './examPublish.service.js';
import { ExamReviewService } from './examReview.service.js';

@Roles(Role.Teacher)
@Controller()
export class ExamReviewController {
  constructor(
    private readonly examReviewService: ExamReviewService,
    private readonly examPenaltyService: ExamPenaltyService,
    private readonly examPublishService: ExamPublishService,
  ) {}

  @Get('exams/:examId/code-answers')
  findCodeAnswers(
    @Param('examId', { schema: idSchema }) examId: string,
    @Query({ schema: codeAnswerQuerySchema })
    codeAnswerQuery: CodeAnswerQueryDto,
    @CurrentUser() user: LoggedInUser,
  ): Promise<ExamReviewAnswerDto[]> {
    return this.examReviewService.findCodeAnswers(
      examId,
      codeAnswerQuery,
      user,
    );
  }

  @Get('exams/:examId/code-answers/to-rerun')
  findAnswersToRerun(
    @Param('examId', { schema: idSchema }) examId: string,
    @CurrentUser() user: LoggedInUser,
  ): Promise<ExamReviewAnswerDto[]> {
    return this.examReviewService.findAnswersToRerun(examId, user);
  }

  @ResponseMessage('marks saved')
  @Patch('exam-answers/:answerId/marks')
  markAnswer(
    @Param('answerId', { schema: idSchema }) answerId: string,
    @Body({ schema: markExamAnswerSchema })
    markExamAnswerDto: MarkExamAnswerDto,
    @CurrentUser() user: LoggedInUser,
  ): Promise<ExamReviewAnswerDto> {
    return this.examReviewService.markAnswer(answerId, markExamAnswerDto, user);
  }

  @ResponseMessage('result of the run saved')
  @Put('exam-answers/:answerId/rerun')
  saveRerun(
    @Param('answerId', { schema: idSchema }) answerId: string,
    @Body({ schema: rerunSchema }) rerunDto: RerunDto,
    @CurrentUser() user: LoggedInUser,
  ): Promise<ExamReviewAnswerDto> {
    return this.examReviewService.saveRerun(
      answerId,
      rerunDto.passedTests,
      user,
    );
  }

  @ResponseMessage('flag saved')
  @Patch('exam-answers/:answerId/flag')
  setFlag(
    @Param('answerId', { schema: idSchema }) answerId: string,
    @Body({ schema: flagSchema }) flagDto: FlagDto,
    @CurrentUser() user: LoggedInUser,
  ): Promise<ExamReviewAnswerDto> {
    return this.examReviewService.setFlag(answerId, flagDto.isFlagged, user);
  }

  @ResponseMessage('result published')
  @HttpCode(HttpStatus.OK)
  @Post('exam-attempts/:attemptId/publish')
  publishAttempt(
    @Param('attemptId', { schema: idSchema }) attemptId: string,
    @CurrentUser() user: LoggedInUser,
  ): Promise<void> {
    return this.examPublishService.publishAttempt(attemptId, user);
  }

  @ResponseMessage('results published')
  @HttpCode(HttpStatus.OK)
  @Post('exams/:examId/publish-results')
  publishReadyAttempts(
    @Param('examId', { schema: idSchema }) examId: string,
    @CurrentUser() user: LoggedInUser,
  ): Promise<PublishResultDto> {
    return this.examPublishService.publishReadyAttempts(examId, user);
  }

  @Get('exam-answers/:answerId/penalty-logs')
  findPenaltyLogs(
    @Param('answerId', { schema: idSchema }) answerId: string,
    @CurrentUser() user: LoggedInUser,
  ): Promise<PenaltyLogResponseDto[]> {
    return this.examPenaltyService.findPenaltyLogs(answerId, user);
  }

  @ResponseMessage('penalty suggested')
  @Put('exam-answers/:answerId/penalty-suggestion')
  suggestPenalty(
    @Param('answerId', { schema: idSchema }) answerId: string,
    @Body({ schema: penaltySchema }) penaltyDto: PenaltyDto,
    @CurrentUser() user: LoggedInUser,
  ): Promise<ExamReviewAnswerDto> {
    return this.examPenaltyService.suggestPenalty(answerId, penaltyDto, user);
  }

  @Roles(Role.Admin)
  @ResponseMessage('suggestion rejected')
  @Delete('exam-answers/:answerId/penalty-suggestion')
  rejectSuggestion(
    @Param('answerId', { schema: idSchema }) answerId: string,
  ): Promise<ExamReviewAnswerDto> {
    return this.examPenaltyService.rejectSuggestion(answerId);
  }

  @Roles(Role.Admin)
  @ResponseMessage('penalty applied')
  @Put('exam-answers/:answerId/penalty')
  applyPenalty(
    @Param('answerId', { schema: idSchema }) answerId: string,
    @Body({ schema: penaltySchema }) penaltyDto: PenaltyDto,
    @CurrentUser() user: LoggedInUser,
  ): Promise<ExamReviewAnswerDto> {
    return this.examPenaltyService.applyPenalty(answerId, penaltyDto, user.id);
  }

  @Roles(Role.Admin)
  @ResponseMessage('penalty removed')
  @Delete('exam-answers/:answerId/penalty')
  removePenalty(
    @Param('answerId', { schema: idSchema }) answerId: string,
    @CurrentUser() user: LoggedInUser,
  ): Promise<ExamReviewAnswerDto> {
    return this.examPenaltyService.removePenalty(answerId, user.id);
  }
}
