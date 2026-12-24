import { calculateScore } from './calculateScore.js';

describe('calculateScore', () => {
  it('gives full marks for three answers of a third each', () => {
    const answers = [0.333333, 0.333333, 0.333333].map((points) => ({
      points,
      penaltyPoints: null,
    }));

    expect(calculateScore(answers, 1)).toBe(100);
  });

  it('takes a penalty off the answer it belongs to', () => {
    const answers = [
      { points: 2, penaltyPoints: 1 },
      { points: 2, penaltyPoints: null },
    ];

    expect(calculateScore(answers, 4)).toBe(75);
  });

  it('counts an answer without marks as zero', () => {
    const answers = [{ points: null, penaltyPoints: null }];

    expect(calculateScore(answers, 5)).toBe(0);
  });
});
