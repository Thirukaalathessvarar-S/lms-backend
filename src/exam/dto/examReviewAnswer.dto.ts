import { ReviewAnswerDto } from '../../question/dto/reviewAnswer.dto.js';
import { ExamAnswer } from '../entity/examAnswer.entity.js';

export class ExamReviewAnswerDto extends ReviewAnswerDto {
  maxMarks: number;
  feedback: string | null;
  rerunPassed: boolean | null;
  rerunAt: Date | null;
  reviewedById: string | null;
  reviewedAt: Date | null;

  // Needs the attempt and question relations to be loaded
  static fromAnswer(answer: ExamAnswer): ExamReviewAnswerDto {
    return {
      ...ReviewAnswerDto.fromEntity(answer),
      maxMarks: answer.question.marks,
      feedback: answer.feedback,
      rerunPassed: answer.rerunPassed,
      rerunAt: answer.rerunAt,
      reviewedById: answer.reviewedById,
      reviewedAt: answer.reviewedAt,
    };
  }
}
