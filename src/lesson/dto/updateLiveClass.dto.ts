import * as yup from 'yup';
import { liveClassFields, recordingUrlSchema } from './liveClassFields.js';

export class UpdateLiveClassDto {
  title?: string;
  order?: number;
  notes?: string;
  meetingUrl?: string;
  startsAt?: Date;
  durationMinutes?: number;
  recordingUrl?: string;
}

export const updateLiveClassSchema: yup.ObjectSchema<UpdateLiveClassDto> = yup
  .object({ ...liveClassFields, recordingUrl: recordingUrlSchema })
  .noUnknown();
