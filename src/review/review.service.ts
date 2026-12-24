import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, type FindOptionsWhere, Repository } from 'typeorm';
import type { LoggedInUser } from '../common/decorators/currentUser.decorator.js';
import { PageQueryDto } from '../common/dto/pageQuery.dto.js';
import { type AppEvent, AppEventName } from '../common/event/appEvent.js';
import { TransactionService } from '../common/transaction/transaction.service.js';
import { isUniqueViolation } from '../common/utils/isUniqueViolation.js';
import { PagedResult } from '../common/utils/pagedResult.js';
import { CourseService } from '../course/course.service.js';
import { Course } from '../course/entity/course.entity.js';
import { EnrollmentService } from '../enrollment/enrollment.service.js';
import { CreateReviewDto } from './dto/createReview.dto.js';
import { MyReviewResponseDto } from './dto/myReviewResponse.dto.js';
import { ReviewResponseDto } from './dto/reviewResponse.dto.js';
import { UpdateReviewDto } from './dto/updateReview.dto.js';
import { CourseReview, ReviewStatus } from './entity/courseReview.entity.js';

@Injectable()
export class ReviewService {
  constructor(
    @InjectRepository(CourseReview)
    private readonly reviewRepository: Repository<CourseReview>,
    private readonly transactionService: TransactionService,
    private readonly courseService: CourseService,
    private readonly enrollmentService: EnrollmentService,
  ) {}

  async findCourseReviews(
    courseId: string,
    pageQuery: PageQueryDto,
    user: LoggedInUser,
  ): Promise<PagedResult<ReviewResponseDto>> {
    await this.courseService.findVisibleCourseOrFail(courseId, user);

    return this.findReviewPage(
      { courseId, status: ReviewStatus.Approved },
      pageQuery,
    );
  }

  findPendingReviews(
    pageQuery: PageQueryDto,
  ): Promise<PagedResult<ReviewResponseDto>> {
    return this.findReviewPage({ status: ReviewStatus.Pending }, pageQuery);
  }

  async findMyReview(
    courseId: string,
    studentId: string,
  ): Promise<MyReviewResponseDto> {
    const review = await this.reviewRepository.findOneBy({
      courseId,
      studentId,
    });
    if (!review) {
      throw new NotFoundException('Review not found');
    }

    return MyReviewResponseDto.fromEntity(review);
  }

  async createReview(
    createReviewDto: CreateReviewDto,
    studentId: string,
  ): Promise<MyReviewResponseDto> {
    const enrollment = await this.enrollmentService.findCurrentEnrollment(
      studentId,
      createReviewDto.courseId,
    );
    if (!enrollment) {
      throw new ForbiddenException('Only enrolled students can review');
    }

    const review = this.reviewRepository.create({
      courseId: createReviewDto.courseId,
      studentId,
      rating: createReviewDto.rating,
      body: createReviewDto.body,
    });
    const savedReview = await this.saveNewReview(review);

    return MyReviewResponseDto.fromEntity(savedReview);
  }

  async updateReview(
    reviewId: string,
    updateReviewDto: UpdateReviewDto,
    studentId: string,
  ): Promise<MyReviewResponseDto> {
    const review = await this.findReviewOrFail(reviewId);
    this.checkIsAuthor(review, studentId);

    review.rating = updateReviewDto.rating ?? review.rating;
    review.body = updateReviewDto.body ?? review.body;
    review.status = ReviewStatus.Pending;
    await this.saveReviewAndRating(review, AppEventName.ReviewSubmitted);

    return MyReviewResponseDto.fromEntity(review);
  }

  async removeReview(reviewId: string, studentId: string): Promise<void> {
    const review = await this.findReviewOrFail(reviewId);
    this.checkIsAuthor(review, studentId);

    await this.transactionService.run(async ({ manager }) => {
      await manager.delete(CourseReview, review.id);
      await this.recalculateRating(review.courseId, manager);
    });
  }

  approveReview(reviewId: string): Promise<ReviewResponseDto> {
    return this.changeStatus(
      reviewId,
      ReviewStatus.Approved,
      AppEventName.ReviewApproved,
    );
  }

  rejectReview(reviewId: string): Promise<ReviewResponseDto> {
    return this.changeStatus(
      reviewId,
      ReviewStatus.Rejected,
      AppEventName.ReviewRejected,
    );
  }

  private async findReviewPage(
    where: FindOptionsWhere<CourseReview>,
    pageQuery: PageQueryDto,
  ): Promise<PagedResult<ReviewResponseDto>> {
    const [reviews, total] = await this.reviewRepository.findAndCount({
      where,
      relations: { student: true },
      order: { createdAt: 'DESC', id: 'ASC' },
      skip: pageQuery.skip,
      take: pageQuery.limit,
    });
    const reviewResponses = reviews.map((review) =>
      ReviewResponseDto.fromEntity(review),
    );

    return new PagedResult(reviewResponses, total, pageQuery.skip);
  }

  private async saveNewReview(review: CourseReview): Promise<CourseReview> {
    try {
      return await this.transactionService.run(
        async ({ manager, addEvent }) => {
          const savedReview = await manager.save(review);
          addEvent(this.createEvent(AppEventName.ReviewSubmitted, savedReview));

          return savedReview;
        },
      );
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new ConflictException('You have already reviewed this course');
      }
      throw error;
    }
  }

  private async changeStatus(
    reviewId: string,
    status: ReviewStatus,
    eventName: AppEventName,
  ): Promise<ReviewResponseDto> {
    const review = await this.findReviewOrFail(reviewId);

    review.status = status;
    await this.saveReviewAndRating(review, eventName);

    return ReviewResponseDto.fromEntity(review);
  }

  private async findReviewOrFail(reviewId: string): Promise<CourseReview> {
    const review = await this.reviewRepository.findOne({
      where: { id: reviewId },
      relations: { student: true },
    });
    if (!review) {
      throw new NotFoundException('Review not found');
    }

    return review;
  }

  private checkIsAuthor(review: CourseReview, studentId: string): void {
    if (review.studentId !== studentId) {
      throw new ForbiddenException('You can change only your own review');
    }
  }

  private async saveReviewAndRating(
    review: CourseReview,
    eventName: AppEventName,
  ): Promise<void> {
    await this.transactionService.run(async ({ manager, addEvent }) => {
      await manager.save(review);
      await this.recalculateRating(review.courseId, manager);
      if (eventName !== AppEventName.ReviewApproved) {
        addEvent(this.createEvent(eventName, review));
        return;
      }

      const { teacherId } = await manager.findOneByOrFail(Course, {
        id: review.courseId,
      });
      const event = this.createEvent(eventName, review);
      addEvent({
        ...event,
        recipients: { userIds: [review.studentId, teacherId] },
      });
    });
  }

  private createEvent(name: AppEventName, review: CourseReview): AppEvent {
    const isForAdmins = name === AppEventName.ReviewSubmitted;

    return {
      name,
      recipients: isForAdmins
        ? { includesAdmins: true }
        : { userIds: [review.studentId] },
      details: {},
      link: `/courses/${review.courseId}/reviews`,
    };
  }

  private async recalculateRating(
    courseId: string,
    manager: EntityManager,
  ): Promise<void> {
    // The lock makes two decisions on the same course wait for each other.
    // Without it both could count before the other one is saved.
    await manager.findOneOrFail(Course, {
      where: { id: courseId },
      lock: { mode: 'pessimistic_write' },
    });

    const approvedReviews = { courseId, status: ReviewStatus.Approved };
    const ratingCount = await manager.countBy(CourseReview, approvedReviews);
    const ratingAverage = await manager.average(
      CourseReview,
      'rating',
      approvedReviews,
    );
    await manager.update(Course, courseId, {
      ratingCount,
      ratingAverage: ratingAverage ?? 0,
    });
  }
}
