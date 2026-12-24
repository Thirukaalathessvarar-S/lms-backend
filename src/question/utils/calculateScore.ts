type MarkedAnswer = { points: number | null; penaltyPoints: number | null };

// Points are kept as marked. A penalty is taken off here, so removing it later
// gives the first score back.
export function calculateScore(
  answers: MarkedAnswer[],
  totalMarks: number,
): number {
  const earnedMarks = answers.reduce(
    (total, answer) =>
      total + Math.max(0, (answer.points ?? 0) - (answer.penaltyPoints ?? 0)),
    0,
  );
  const scorePercent = totalMarks === 0 ? 0 : (earnedMarks * 100) / totalMarks;

  return Math.round(scorePercent * 100) / 100;
}
