import * as yup from 'yup';
import { liveClassFields } from './liveClassFields.js';

export class CreateLiveClassDto {
  title: string;
  order: number;
  notes?: string;
  meetingUrl: string;
  startsAt: Date;
  durationMinutes: number;
}

export const createLiveClassSchema: yup.ObjectSchema<CreateLiveClassDto> = yup
  .object({
    title: liveClassFields.title.required(),
    order: liveClassFields.order.required(),
    notes: liveClassFields.notes,
    meetingUrl: liveClassFields.meetingUrl.required(),
    startsAt: liveClassFields.startsAt.required(),
    durationMinutes: liveClassFields.durationMinutes.required(),
  })
  .noUnknown();
