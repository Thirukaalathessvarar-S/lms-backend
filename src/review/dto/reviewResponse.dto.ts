import { CourseReview, ReviewStatus } from '../entity/courseReview.entity.js';

export class ReviewResponseDto {
  id: string;
  courseId: string;
  studentName: string;
  rating: number;
  body: string;
  status: ReviewStatus;
  createdAt: Date;
  updatedAt: Date;

  // Needs the student relation to be loaded
  static fromEntity(review: CourseReview): ReviewResponseDto {
    return {
      id: review.id,
      courseId: review.courseId,
      studentName: `${review.student.firstName} ${review.student.lastName}`,
      rating: review.rating,
      body: review.body,
      status: review.status,
      createdAt: review.createdAt,
      updatedAt: review.updatedAt,
    };
  }
}
