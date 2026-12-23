import { CourseReview, ReviewStatus } from '../entity/courseReview.entity.js';

// Even the author cannot read a review that is not approved, only its status
export class MyReviewResponseDto {
  id: string;
  courseId: string;
  status: ReviewStatus;
  rating: number | null;
  body: string | null;

  static fromEntity(review: CourseReview): MyReviewResponseDto {
    const isApproved = review.status === ReviewStatus.Approved;

    return {
      id: review.id,
      courseId: review.courseId,
      status: review.status,
      rating: isApproved ? review.rating : null,
      body: isApproved ? review.body : null,
    };
  }
}
