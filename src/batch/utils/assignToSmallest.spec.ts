import { assignToSmallest } from './assignToSmallest.js';

function countIn(places: { batchId: string }[], batchId: string): number {
  return places.filter((place) => place.batchId === batchId).length;
}

describe('assignToSmallest', () => {
  it('splits new students as equally as possible', () => {
    const places = assignToSmallest(
      ['s1', 's2', 's3', 's4', 's5'],
      [
        { batchId: 'a', studentCount: 0 },
        { batchId: 'b', studentCount: 0 },
      ],
    );

    expect([countIn(places, 'a'), countIn(places, 'b')]).toEqual([3, 2]);
  });

  it('fills up the smaller batch first', () => {
    const places = assignToSmallest(
      ['s1', 's2', 's3'],
      [
        { batchId: 'a', studentCount: 3 },
        { batchId: 'b', studentCount: 1 },
      ],
    );

    expect([countIn(places, 'a'), countIn(places, 'b')]).toEqual([1, 2]);
  });
});
