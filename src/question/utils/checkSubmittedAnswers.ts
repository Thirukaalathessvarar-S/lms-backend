import { BadRequestException } from '@nestjs/common';
import type { SubmittedAnswerDto } from '../dto/submittedAnswer.dto.js';
import { parseAnswer, type QuestionAnswer } from '../questionAnswer.js';
import type { QuestionType } from '../questionType.js';

// Returns the checked answers by question id
export function checkSubmittedAnswers(
  submittedAnswers: SubmittedAnswerDto[],
  questions: { id: string; type: QuestionType }[],
): Map<string, QuestionAnswer | null> {
  const answers = new Map<string, QuestionAnswer | null>();
  for (const { questionId, answer } of submittedAnswers) {
    const question = questions.find(({ id }) => id === questionId);
    if (!question) {
      throw new BadRequestException('This question is not in the attempt');
    }
    if (answers.has(questionId)) {
      throw new BadRequestException('A question can be answered only once');
    }

    answers.set(questionId, parseAnswer(question.type, answer));
  }

  return answers;
}
