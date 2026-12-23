import { ForbiddenException } from '@nestjs/common';
import type { DataSource, Repository } from 'typeorm';
import type { CourseService } from '../course/course.service.js';
import { Course } from '../course/entity/course.entity.js';
import type { EnrollmentService } from '../enrollment/enrollment.service.js';
import { CourseReview, ReviewStatus } from './entity/courseReview.entity.js';
import { ReviewService } from './review.service.js';

const approvedReview = {
  id: 'review-1',
  courseId: 'course-1',
  studentId: 'student-1',
  rating: 5,
  body: 'Great',
  status: ReviewStatus.Approved,
};

function createService(isEnrolled = true) {
  const reviewRepository = {
    create: vi.fn((values) => values),
    save: vi.fn(async (review) => ({
      status: ReviewStatus.Pending,
      ...review,
    })),
    findOne: vi.fn().mockResolvedValue({ ...approvedReview }),
  };
  const manager = {
    save: vi.fn(),
    update: vi.fn(),
    findOneOrFail: vi.fn(),
    countBy: vi.fn().mockResolvedValue(0),
    average: vi.fn().mockResolvedValue(null),
  };
  const dataSource = {
    transaction: vi.fn((work: (value: unknown) => unknown) => work(manager)),
  };
  const enrollmentService = {
    findCurrentEnrollment: async () => (isEnrolled ? {} : null),
  };
  const reviewService = new ReviewService(
    reviewRepository as unknown as Repository<CourseReview>,
    dataSource as unknown as DataSource,
    {} as CourseService,
    enrollmentService as unknown as EnrollmentService,
  );

  return { reviewService, manager };
}

describe('ReviewService', () => {
  it('does not show a pending review to its author', async () => {
    const { reviewService } = createService();

    const review = await reviewService.createReview(
      { courseId: 'course-1', rating: 5, body: 'Great' },
      'student-1',
    );

    expect(review.status).toBe(ReviewStatus.Pending);
    expect(review.body).toBeNull();
  });

  it('refuses a review from a student who is not enrolled', async () => {
    const { reviewService } = createService(false);

    await expect(
      reviewService.createReview(
        { courseId: 'course-1', rating: 5, body: 'Great' },
        'student-1',
      ),
    ).rejects.toThrow(ForbiddenException);
  });

  it('sets an edited review back to pending and updates the rating', async () => {
    const { reviewService, manager } = createService();

    const review = await reviewService.updateReview(
      'review-1',
      { rating: 1 },
      'student-1',
    );

    expect(review.status).toBe(ReviewStatus.Pending);
    expect(manager.update).toHaveBeenCalledWith(Course, 'course-1', {
      ratingCount: 0,
      ratingAverage: 0,
    });
  });

  it('stops a student from changing the review of someone else', async () => {
    const { reviewService } = createService();

    await expect(
      reviewService.updateReview('review-1', { rating: 1 }, 'student-2'),
    ).rejects.toThrow(ForbiddenException);
  });
});
