import type { QuestionAnswer } from '../questionAnswer.js';
import type { CodeSettings, QuestionSettings } from '../questionSettings.js';
import { CodeLanguage, QuestionType } from '../questionType.js';
import { markAnswer } from './markAnswer.js';

const options = [
  { id: 'right-1', isCorrect: true },
  { id: 'right-2', isCorrect: true },
  { id: 'wrong-1', isCorrect: false },
  { id: 'wrong-2', isCorrect: false },
];
const testCase = { input: '', expectedOutput: '', isHidden: false };
const pythonSettings: CodeSettings = {
  language: CodeLanguage.Python,
  starterCode: '',
  referenceSolution: 'pass',
  testCases: [testCase, testCase, testCase, testCase],
};

function mark(
  type: QuestionType,
  settings: QuestionSettings,
  answer: QuestionAnswer | null,
): number | null {
  return markAnswer({ type, settings, options }, answer);
}

describe('markAnswer', () => {
  it('gives nothing for a question without an answer', () => {
    expect(mark(QuestionType.Essay, {}, null)).toBe(0);
  });

  it('gives a single choice all of the marks or none', () => {
    const markPick = (optionIds: string[]) =>
      mark(QuestionType.Single, {}, { optionIds });

    expect(markPick(['right-1'])).toBe(1);
    expect(markPick(['wrong-1'])).toBe(0);
    expect(markPick(['right-1', 'wrong-1'])).toBe(0);
  });

  it('takes wrong picks away from right picks, but never below zero', () => {
    const markPicks = (optionIds: string[]) =>
      mark(QuestionType.Multiple, {}, { optionIds });

    expect(markPicks(['right-1', 'right-2'])).toBe(1);
    expect(markPicks(['right-1'])).toBe(0.5);
    expect(markPicks(['right-1', 'right-2', 'wrong-1'])).toBe(0.5);
    expect(markPicks(['wrong-1', 'wrong-2'])).toBe(0);
  });

  it('counts an option that is sent twice only once', () => {
    const optionIds = ['right-1', 'right-1'];

    expect(mark(QuestionType.Multiple, {}, { optionIds })).toBe(0.5);
  });

  it('ignores capitals and extra spaces in a blank', () => {
    const settings = { blanks: [['New Delhi', 'Delhi'], ['Paris']] };
    const answer = { blanks: ['  new   DELHI ', 'London'] };

    expect(mark(QuestionType.FillBlank, settings, answer)).toBe(0.5);
  });

  it('gives a share for each right pair', () => {
    const settings = {
      pairs: [
        { left: 'a', right: '1' },
        { left: 'b', right: '2' },
      ],
    };

    expect(mark(QuestionType.Matching, settings, { matches: ['1', '1'] })).toBe(
      0.5,
    );
  });

  it('gives a share for each item in the right place', () => {
    const settings = { items: ['a', 'b', 'c', 'd'] };

    expect(
      mark(QuestionType.Ordering, settings, { items: ['a', 'c', 'b', 'd'] }),
    ).toBe(0.5);
  });

  it('accepts a spot inside the area, with its border', () => {
    const settings = {
      image: { key: 'k', name: 'n' },
      area: {
        leftPercent: 10,
        topPercent: 10,
        widthPercent: 20,
        heightPercent: 20,
      },
    } as unknown as QuestionSettings;
    const markSpot = (xPercent: number, yPercent: number) =>
      mark(QuestionType.Hotspot, settings, { xPercent, yPercent });

    expect(markSpot(30, 30)).toBe(1);
    expect(markSpot(31, 30)).toBe(0);
  });

  it('gives code a share for each passed test', () => {
    const passedTests = [true, true, false, false];

    expect(
      mark(QuestionType.Code, pythonSettings, { code: '', passedTests }),
    ).toBe(0.5);
  });

  it('ignores more test results than there are tests', () => {
    const passedTests = [false, false, false, false, true, true];

    expect(
      mark(QuestionType.Code, pythonSettings, { code: '', passedTests }),
    ).toBe(0);
  });

  it('leaves essays to a person', () => {
    expect(mark(QuestionType.Essay, {}, { text: 'My answer' })).toBeNull();
  });
});
