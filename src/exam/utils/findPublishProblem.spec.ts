import { QuestionType } from '../../question/questionType.js';
import type { ExamAnswer } from '../entity/examAnswer.entity.js';
import { findPublishProblem } from './findPublishProblem.js';

function createAnswer(
  type: QuestionType,
  difference: Partial<ExamAnswer> = {},
): ExamAnswer {
  return {
    question: { type },
    answer: null,
    points: 1,
    isFlagged: false,
    reviewedAt: null,
    rerunAt: null,
    suggestedById: null,
    ...difference,
  } as ExamAnswer;
}

const passedCode = { code: 'x', passedTests: [true] };

describe('findPublishProblem', () => {
  it('finds nothing when everything is marked and reviewed', () => {
    const answers = [
      createAnswer(QuestionType.Single),
      createAnswer(QuestionType.Code, {
        answer: passedCode,
        rerunAt: new Date(),
      }),
    ];

    expect(findPublishProblem(answers)).toBeNull();
  });

  it('does not ask to run code again that passed no test', () => {
    const answer = createAnswer(QuestionType.Code, {
      answer: { code: 'x', passedTests: [false] },
    });

    expect(findPublishProblem([answer])).toBeNull();
  });

  it.each([
    ['an answer without marks', { points: null }],
    ['passed code that was not run again', { answer: passedCode }],
    ['a flagged answer that nobody reviewed', { isFlagged: true }],
    ['an open suggestion', { suggestedById: 'teacher-1' }],
  ])('stops at %s', (_name, difference) => {
    const answer = createAnswer(QuestionType.Code, difference);

    expect(findPublishProblem([answer])).not.toBeNull();
  });
});
