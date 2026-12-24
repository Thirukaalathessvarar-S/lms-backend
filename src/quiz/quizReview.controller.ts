import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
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
import { ReviewAnswerDto } from '../question/dto/reviewAnswer.dto.js';
import { QuizReviewService } from './quizReview.service.js';

@Roles(Role.Teacher)
@Controller()
export class QuizReviewController {
  constructor(private readonly quizReviewService: QuizReviewService) {}

  @Get('quizzes/:quizId/code-answers')
  findCodeAnswers(
    @Param('quizId', { schema: idSchema }) quizId: string,
    @Query({ schema: codeAnswerQuerySchema })
    codeAnswerQuery: CodeAnswerQueryDto,
    @CurrentUser() user: LoggedInUser,
  ): Promise<ReviewAnswerDto[]> {
    return this.quizReviewService.findCodeAnswers(
      quizId,
      codeAnswerQuery,
      user,
    );
  }

  @Get('quiz-answers/:answerId/penalty-logs')
  findPenaltyLogs(
    @Param('answerId', { schema: idSchema }) answerId: string,
    @CurrentUser() user: LoggedInUser,
  ): Promise<PenaltyLogResponseDto[]> {
    return this.quizReviewService.findPenaltyLogs(answerId, user);
  }

  @ResponseMessage('flag saved')
  @Patch('quiz-answers/:answerId/flag')
  setFlag(
    @Param('answerId', { schema: idSchema }) answerId: string,
    @Body({ schema: flagSchema }) flagDto: FlagDto,
    @CurrentUser() user: LoggedInUser,
  ): Promise<ReviewAnswerDto> {
    return this.quizReviewService.setFlag(answerId, flagDto.isFlagged, user);
  }

  @ResponseMessage('penalty suggested')
  @Put('quiz-answers/:answerId/penalty-suggestion')
  suggestPenalty(
    @Param('answerId', { schema: idSchema }) answerId: string,
    @Body({ schema: penaltySchema }) penaltyDto: PenaltyDto,
    @CurrentUser() user: LoggedInUser,
  ): Promise<ReviewAnswerDto> {
    return this.quizReviewService.suggestPenalty(answerId, penaltyDto, user);
  }

  @Roles(Role.Admin)
  @ResponseMessage('suggestion rejected')
  @Delete('quiz-answers/:answerId/penalty-suggestion')
  rejectSuggestion(
    @Param('answerId', { schema: idSchema }) answerId: string,
  ): Promise<ReviewAnswerDto> {
    return this.quizReviewService.rejectSuggestion(answerId);
  }

  @Roles(Role.Admin)
  @ResponseMessage('penalty applied')
  @Put('quiz-answers/:answerId/penalty')
  applyPenalty(
    @Param('answerId', { schema: idSchema }) answerId: string,
    @Body({ schema: penaltySchema }) penaltyDto: PenaltyDto,
    @CurrentUser() user: LoggedInUser,
  ): Promise<ReviewAnswerDto> {
    return this.quizReviewService.applyPenalty(answerId, penaltyDto, user.id);
  }

  @Roles(Role.Admin)
  @ResponseMessage('penalty removed')
  @Delete('quiz-answers/:answerId/penalty')
  removePenalty(
    @Param('answerId', { schema: idSchema }) answerId: string,
    @CurrentUser() user: LoggedInUser,
  ): Promise<ReviewAnswerDto> {
    return this.quizReviewService.removePenalty(answerId, user.id);
  }
}
