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
import {
  CurrentUser,
  type LoggedInUser,
} from '../common/decorators/currentUser.decorator.js';
import { ResponseMessage } from '../common/decorators/responseMessage.decorator.js';
import { PageQueryDto, pageQuerySchema } from '../common/dto/pageQuery.dto.js';
import { idSchema } from '../common/schema/idSchema.js';
import type { PagedResult } from '../common/utils/pagedResult.js';
import { CommentResponseDto } from './dto/commentResponse.dto.js';
import {
  CreateCommentDto,
  createCommentSchema,
} from './dto/createComment.dto.js';
import { LikeResponseDto } from './dto/likeResponse.dto.js';
import {
  UpdateCommentDto,
  updateCommentSchema,
} from './dto/updateComment.dto.js';
import { LessonCommentService } from './lessonComment.service.js';

@Controller()
export class LessonCommentController {
  constructor(private readonly lessonCommentService: LessonCommentService) {}

  @Get('lessons/:lessonId/comments')
  findTopComments(
    @Param('lessonId', { schema: idSchema }) lessonId: string,
    @Query({ schema: pageQuerySchema }) pageQuery: PageQueryDto,
    @CurrentUser() user: LoggedInUser,
  ): Promise<PagedResult<CommentResponseDto>> {
    return this.lessonCommentService.findTopComments(lessonId, pageQuery, user);
  }

  @ResponseMessage('comment saved')
  @Post('lessons/:lessonId/comments')
  createComment(
    @Param('lessonId', { schema: idSchema }) lessonId: string,
    @Body({ schema: createCommentSchema }) createCommentDto: CreateCommentDto,
    @CurrentUser() user: LoggedInUser,
  ): Promise<CommentResponseDto> {
    return this.lessonCommentService.createComment(
      lessonId,
      createCommentDto,
      user,
    );
  }

  @Get('lesson-comments/:commentId/replies')
  findReplies(
    @Param('commentId', { schema: idSchema }) commentId: string,
    @Query({ schema: pageQuerySchema }) pageQuery: PageQueryDto,
    @CurrentUser() user: LoggedInUser,
  ): Promise<PagedResult<CommentResponseDto>> {
    return this.lessonCommentService.findReplies(commentId, pageQuery, user);
  }

  @ResponseMessage('comment updated')
  @Patch('lesson-comments/:commentId')
  updateComment(
    @Param('commentId', { schema: idSchema }) commentId: string,
    @Body({ schema: updateCommentSchema }) updateCommentDto: UpdateCommentDto,
    @CurrentUser() user: LoggedInUser,
  ): Promise<CommentResponseDto> {
    return this.lessonCommentService.updateComment(
      commentId,
      updateCommentDto.body,
      user,
    );
  }

  @ResponseMessage('comment deleted')
  @Delete('lesson-comments/:commentId')
  removeComment(
    @Param('commentId', { schema: idSchema }) commentId: string,
    @CurrentUser() user: LoggedInUser,
  ): Promise<void> {
    return this.lessonCommentService.removeComment(commentId, user);
  }

  @ResponseMessage('like updated')
  @HttpCode(HttpStatus.OK)
  @Post('lesson-comments/:commentId/like')
  toggleLike(
    @Param('commentId', { schema: idSchema }) commentId: string,
    @CurrentUser() user: LoggedInUser,
  ): Promise<LikeResponseDto> {
    return this.lessonCommentService.toggleLike(commentId, user);
  }
}
