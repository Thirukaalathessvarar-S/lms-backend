import {
  createQuestionSchema,
  type QuestionContent,
} from './questionContent.js';
import { QUIZ_QUESTION_TYPES, QuestionType } from './questionType.js';

const quizQuestionSchema = createQuestionSchema(QUIZ_QUESTION_TYPES);
const right = { body: 'A', isCorrect: true };
const wrong = { body: 'B', isCorrect: false };

function check(question: object): Promise<QuestionContent> {
  return quizQuestionSchema.validate({ body: 'Question', ...question });
}

describe('createQuestionSchema', () => {
  it('needs no settings for a choice question', async () => {
    const question = await check({
      type: QuestionType.Single,
      options: [right, wrong],
    });

    expect(question.settings).toEqual({});
    expect(question.marks).toBe(1);
  });

  it.each([
    ['an essay in a quiz', { type: QuestionType.Essay }],
    [
      'a single choice with two correct options',
      { type: QuestionType.Single, options: [right, right] },
    ],
    [
      'a multiple choice without a correct option',
      { type: QuestionType.Multiple, options: [wrong, wrong] },
    ],
    [
      'true or false with other options',
      { type: QuestionType.TrueFalse, options: [right, wrong] },
    ],
    ['blanks without settings', { type: QuestionType.FillBlank }],
    [
      'options on a question that has none',
      {
        type: QuestionType.Ordering,
        settings: { items: ['a', 'b', 'c'] },
        options: [right, wrong],
      },
    ],
  ])('refuses %s', async (_name, question) => {
    await expect(check(question)).rejects.toThrow();
  });
});
