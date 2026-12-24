import * as yup from 'yup';
import { lessonFields } from './lessonFields.js';

const MAX_DURATION_MINUTES = 12 * 60;

export const liveClassFields = {
  title: lessonFields.title,
  order: lessonFields.order,
  notes: lessonFields.notes,
  meetingUrl: yup
    .string()
    .trim()
    .min(1)
    .max(2048)
    .test(
      'meeting-link',
      'meetingUrl must be an https link from Google Meet or Zoom',
      (url) => url === undefined || isMeetingLink(url),
    ),
  startsAt: yup.date(),
  durationMinutes: yup.number().integer().min(1).max(MAX_DURATION_MINUTES),
};

export const recordingUrlSchema = yup
  .string()
  .trim()
  .url()
  .min(1)
  .max(2048)
  .matches(/^https:/i, 'recordingUrl must be an https link');

function isMeetingLink(url: string): boolean {
  if (!URL.canParse(url)) {
    return false;
  }

  const { protocol, hostname } = new URL(url);
  const isZoom = hostname === 'zoom.us' || hostname.endsWith('.zoom.us');

  return protocol === 'https:' && (isZoom || hostname === 'meet.google.com');
}
