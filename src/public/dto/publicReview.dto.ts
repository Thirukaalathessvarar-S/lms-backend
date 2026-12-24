import { CourseReview } from '../../review/entity/courseReview.entity.js';

export class PublicReviewDto {
  rating: number;
  body: string;
  createdAt: Date;
  // First name and first letter of the last name, for example "Asha R."
  reviewerName: string;

  static fromEntity(review: CourseReview): PublicReviewDto {
    const { firstName, lastName } = review.student;
    // Array.from keeps letters whole that take two places in a JavaScript text
    const [lastNameInitial] = Array.from(lastName);

    return {
      rating: review.rating,
      body: review.body,
      createdAt: review.createdAt,
      reviewerName: `${firstName} ${lastNameInitial}.`,
    };
  }
}
