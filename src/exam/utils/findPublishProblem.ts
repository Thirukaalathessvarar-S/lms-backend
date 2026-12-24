import type { CodeAnswer } from '../../question/questionAnswer.js';
import { QuestionType } from '../../question/questionType.js';
import type { ExamAnswer } from '../entity/examAnswer.entity.js';

// Says what still has to be done before a result can be published. Needs the
// question relation to be loaded.
export function findPublishProblem(answers: ExamAnswer[]): string | null {
  if (answers.some((answer) => answer.points === null)) {
    return 'Mark every answer before you publish the result';
  }
  if (answers.some((answer) => claimsPass(answer) && !answer.rerunAt)) {
    return 'Run the code answers again before you publish the result';
  }
  if (answers.some((answer) => answer.isFlagged && !answer.reviewedAt)) {
    return 'Review the flagged answers before you publish the result';
  }
  if (answers.some((answer) => answer.suggestedById !== null)) {
    return 'An admin has to decide on the suggested penalty first';
  }

  return null;
}

export function claimsPass(answer: ExamAnswer): boolean {
  if (answer.question.type !== QuestionType.Code || answer.answer === null) {
    return false;
  }

  return (answer.answer as CodeAnswer).passedTests.includes(true);
}
