import { pickQuestions } from './pickQuestions.js';

const pool = ['a', 'b', 'c', 'd'].map((id) => ({ id }));

function pickIds(questionCount: number, seenIds: string[]): string[] {
  const questions = pickQuestions(pool, questionCount, new Set(seenIds));

  return questions.map((question) => question.id).sort();
}

describe('pickQuestions', () => {
  it('picks as many different questions as the exam asks for', () => {
    expect(new Set(pickIds(3, [])).size).toBe(3);
  });

  it('leaves out the questions a student has seen', () => {
    expect(pickIds(2, ['a', 'b'])).toEqual(['c', 'd']);
  });

  it('uses seen questions only to fill up', () => {
    const pickedIds = pickIds(3, ['a', 'b']);

    expect(pickedIds).toHaveLength(3);
    expect(pickedIds).toEqual(expect.arrayContaining(['c', 'd']));
  });
});
