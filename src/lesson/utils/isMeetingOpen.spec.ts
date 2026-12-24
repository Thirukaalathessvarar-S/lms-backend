import type { Lesson } from '../entity/lesson.entity.js';
import { isMeetingOpen } from './isMeetingOpen.js';

const liveClass = {
  startsAt: new Date('2026-01-01T10:00:00Z'),
  durationMinutes: 60,
  cancelledAt: null,
} as Lesson;

describe('isMeetingOpen', () => {
  it.each([
    ['closed 16 minutes before the start', '09:44', false],
    ['open 15 minutes before the start', '09:45', true],
    ['open until the class ends', '11:00', true],
    ['closed after the class', '11:01', false],
  ])('keeps the link %s', (_name, time, isOpen) => {
    const now = new Date(`2026-01-01T${time}:00Z`);

    expect(isMeetingOpen(liveClass, now)).toBe(isOpen);
  });

  it('never opens a cancelled class', () => {
    const cancelledClass = { ...liveClass, cancelledAt: new Date() } as Lesson;
    const now = new Date('2026-01-01T10:30:00Z');

    expect(isMeetingOpen(cancelledClass, now)).toBe(false);
  });
});
