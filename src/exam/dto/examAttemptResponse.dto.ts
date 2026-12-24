import type {
  AnswerResultDto,
  OpenQuestionDto,
} from '../../question/dto/answerResult.dto.js';
import { ExamAttemptSummaryDto } from './examAttemptSummary.dto.js';
import type { ExamReviewAnswerDto } from './examReviewAnswer.dto.js';

export type ExamAnswerResultDto = AnswerResultDto & {
  maxMarks: number;
  feedback: string | null;
};

export class ExamAttemptResponseDto extends ExamAttemptSummaryDto {
  // For the student during the attempt: the questions and the saved answers
  questions?: OpenQuestionDto[];
  // For the student after the result is published
  results?: ExamAnswerResultDto[];
  // For the staff of the course
  answers?: ExamReviewAnswerDto[];
}
