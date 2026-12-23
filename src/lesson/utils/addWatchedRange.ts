export type WatchedRange = {
  fromSeconds: number;
  toSeconds: number;
};

// Adds the parts of `playedRange` that were not watched before, up to
// `maxNewSeconds`. The result is sorted and has no overlaps.
export function addWatchedRange(
  watchedRanges: WatchedRange[],
  playedRange: WatchedRange,
  maxNewSeconds: number,
): WatchedRange[] {
  const newRanges: WatchedRange[] = [];
  let secondsLeft = maxNewSeconds;

  for (const gap of findUnwatchedParts(watchedRanges, playedRange)) {
    const gapSeconds = gap.toSeconds - gap.fromSeconds;
    const acceptedSeconds = Math.min(gapSeconds, secondsLeft);
    if (acceptedSeconds <= 0) {
      break;
    }

    newRanges.push({
      fromSeconds: gap.fromSeconds,
      toSeconds: gap.fromSeconds + acceptedSeconds,
    });
    secondsLeft -= acceptedSeconds;
  }

  return mergeRanges([...watchedRanges, ...newRanges]);
}

function findUnwatchedParts(
  watchedRanges: WatchedRange[],
  playedRange: WatchedRange,
): WatchedRange[] {
  const unwatchedParts: WatchedRange[] = [];
  let position = playedRange.fromSeconds;

  for (const watchedRange of watchedRanges) {
    const gapEnd = Math.min(watchedRange.fromSeconds, playedRange.toSeconds);
    if (gapEnd > position) {
      unwatchedParts.push({ fromSeconds: position, toSeconds: gapEnd });
    }
    position = Math.max(position, watchedRange.toSeconds);
  }

  if (playedRange.toSeconds > position) {
    unwatchedParts.push({
      fromSeconds: position,
      toSeconds: playedRange.toSeconds,
    });
  }

  return unwatchedParts;
}

function mergeRanges(ranges: WatchedRange[]): WatchedRange[] {
  const sortedRanges = ranges.toSorted(
    (first, second) => first.fromSeconds - second.fromSeconds,
  );
  const mergedRanges: WatchedRange[] = [];

  for (const range of sortedRanges) {
    const previousRange = mergedRanges.at(-1);
    if (previousRange && range.fromSeconds <= previousRange.toSeconds) {
      previousRange.toSeconds = Math.max(
        previousRange.toSeconds,
        range.toSeconds,
      );
    } else {
      mergedRanges.push({ ...range });
    }
  }

  return mergedRanges;
}
