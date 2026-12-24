import { shuffle } from '../../question/utils/shuffle.js';

// Picks at random. `seenIds` go last, so they are used only when the pool has
// too few other questions.
export function pickQuestions<Question extends { id: string }>(
  pool: Question[],
  questionCount: number,
  seenIds: Set<string>,
): Question[] {
  const unseen = pool.filter((question) => !seenIds.has(question.id));
  const seen = pool.filter((question) => seenIds.has(question.id));

  return [...shuffle(unseen), ...shuffle(seen)].slice(0, questionCount);
}
