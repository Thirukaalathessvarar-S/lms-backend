import { randomInt } from 'node:crypto';

export function shuffle<Item>(items: Item[]): Item[] {
  const shuffledItems = [...items];
  for (let index = shuffledItems.length - 1; index > 0; index--) {
    const otherIndex = randomInt(index + 1);
    [shuffledItems[index], shuffledItems[otherIndex]] = [
      shuffledItems[otherIndex],
      shuffledItems[index],
    ];
  }

  return shuffledItems;
}
