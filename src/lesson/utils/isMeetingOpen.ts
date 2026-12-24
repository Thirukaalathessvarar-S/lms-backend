import type { Lesson } from '../entity/lesson.entity.js';

const OPENS_BEFORE_START_MINUTES = 15;
const MILLISECONDS_PER_MINUTE = 60 * 1000;

// Students get the meeting link only around the class itself
export function isMeetingOpen(lesson: Lesson, now: Date): boolean {
  const { startsAt, durationMinutes, cancelledAt } = lesson;
  if (startsAt === null || durationMinutes === null || cancelledAt !== null) {
    return false;
  }

  const minutesSinceStart =
    (now.getTime() - startsAt.getTime()) / MILLISECONDS_PER_MINUTE;

  return (
    minutesSinceStart >= -OPENS_BEFORE_START_MINUTES &&
    minutesSinceStart <= durationMinutes
  );
}
