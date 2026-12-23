import { addWatchedRange } from './addWatchedRange.js';

const NO_LIMIT = Number.MAX_SAFE_INTEGER;

describe('addWatchedRange', () => {
  it('joins parts that touch each other', () => {
    const watchedRanges = addWatchedRange(
      [{ fromSeconds: 0, toSeconds: 10 }],
      { fromSeconds: 10, toSeconds: 20 },
      NO_LIMIT,
    );

    expect(watchedRanges).toEqual([{ fromSeconds: 0, toSeconds: 20 }]);
  });

  it('adds nothing when the same part is played again', () => {
    const watchedRanges = addWatchedRange(
      [{ fromSeconds: 0, toSeconds: 10 }],
      { fromSeconds: 2, toSeconds: 8 },
      NO_LIMIT,
    );

    expect(watchedRanges).toEqual([{ fromSeconds: 0, toSeconds: 10 }]);
  });

  it('leaves out the part that was skipped', () => {
    const watchedRanges = addWatchedRange(
      [{ fromSeconds: 0, toSeconds: 10 }],
      { fromSeconds: 90, toSeconds: 95 },
      NO_LIMIT,
    );

    expect(watchedRanges).toEqual([
      { fromSeconds: 0, toSeconds: 10 },
      { fromSeconds: 90, toSeconds: 95 },
    ]);
  });

  it('counts only new seconds towards the limit', () => {
    const watchedRanges = addWatchedRange(
      [{ fromSeconds: 5, toSeconds: 10 }],
      { fromSeconds: 0, toSeconds: 100 },
      8,
    );

    expect(watchedRanges).toEqual([{ fromSeconds: 0, toSeconds: 13 }]);
  });

  it('adds nothing when no time has passed', () => {
    const watchedRanges = addWatchedRange(
      [],
      { fromSeconds: 0, toSeconds: 100 },
      0,
    );

    expect(watchedRanges).toEqual([]);
  });
});
