import type { AnswerResultDto } from '../../question/dto/answerResult.dto.js';
import type { StudentQuestion } from '../../question/utils/shownQuestion.js';
import { QuizAttemptSummaryDto } from './quizAttemptSummary.dto.js';

export class QuizAttemptResponseDto extends QuizAttemptSummaryDto {
  // While the attempt is open: only the questions
  questions?: StudentQuestion[];
  // After submitting: the marks, the correct answers and the explanations
  results?: AnswerResultDto[];
}
