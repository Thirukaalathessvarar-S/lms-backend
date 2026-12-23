import {
  Body,
  Controller,
  Delete,
  Get,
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
import { CreateReviewDto, createReviewSchema } from './dto/createReview.dto.js';
import { MyReviewResponseDto } from './dto/myReviewResponse.dto.js';
import { ReviewResponseDto } from './dto/reviewResponse.dto.js';
import { UpdateReviewDto, updateReviewSchema } from './dto/updateReview.dto.js';
import { ReviewService } from './review.service.js';

@Controller()
export class ReviewController {
  constructor(private readonly reviewService: ReviewService) {}

  @Get('courses/:courseId/reviews')
  findCourseReviews(
    @Param('courseId', { schema: idSchema }) courseId: string,
    @Query({ schema: pageQuerySchema }) pageQuery: PageQueryDto,
    @CurrentUser() user: LoggedInUser,
  ): Promise<PagedResult<ReviewResponseDto>> {
    return this.reviewService.findCourseReviews(courseId, pageQuery, user);
  }

  @Get('courses/:courseId/reviews/mine')
  findMyReview(
    @Param('courseId', { schema: idSchema }) courseId: string,
    @CurrentUser() user: LoggedInUser,
  ): Promise<MyReviewResponseDto> {
    return this.reviewService.findMyReview(courseId, user.id);
  }

  @Roles(Role.Admin)
  @Get('reviews/pending')
  findPendingReviews(
    @Query({ schema: pageQuerySchema }) pageQuery: PageQueryDto,
  ): Promise<PagedResult<ReviewResponseDto>> {
    return this.reviewService.findPendingReviews(pageQuery);
  }

  @ResponseMessage('review awaiting approval')
  @Post('reviews')
  createReview(
    @Body({ schema: createReviewSchema }) createReviewDto: CreateReviewDto,
    @CurrentUser() user: LoggedInUser,
  ): Promise<MyReviewResponseDto> {
    return this.reviewService.createReview(createReviewDto, user.id);
  }

  @ResponseMessage('review awaiting approval')
  @Patch('reviews/:reviewId')
  updateReview(
    @Param('reviewId', { schema: idSchema }) reviewId: string,
    @Body({ schema: updateReviewSchema }) updateReviewDto: UpdateReviewDto,
    @CurrentUser() user: LoggedInUser,
  ): Promise<MyReviewResponseDto> {
    return this.reviewService.updateReview(reviewId, updateReviewDto, user.id);
  }

  @ResponseMessage('review deleted')
  @Delete('reviews/:reviewId')
  removeReview(
    @Param('reviewId', { schema: idSchema }) reviewId: string,
    @CurrentUser() user: LoggedInUser,
  ): Promise<void> {
    return this.reviewService.removeReview(reviewId, user.id);
  }

  @Roles(Role.Admin)
  @ResponseMessage('review approved')
  @Patch('reviews/:reviewId/approve')
  approveReview(
    @Param('reviewId', { schema: idSchema }) reviewId: string,
  ): Promise<ReviewResponseDto> {
    return this.reviewService.approveReview(reviewId);
  }

  @Roles(Role.Admin)
  @ResponseMessage('review rejected')
  @Patch('reviews/:reviewId/reject')
  rejectReview(
    @Param('reviewId', { schema: idSchema }) reviewId: string,
  ): Promise<ReviewResponseDto> {
    return this.reviewService.rejectReview(reviewId);
  }
}
