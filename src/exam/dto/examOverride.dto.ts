import * as yup from 'yup';

const MAX_EXTRA_SECONDS = 24 * 60 * 60;
const MAX_EXTRA_ATTEMPTS = 20;

const overrideFields = {
  extraSeconds: yup.number().integer().min(0).max(MAX_EXTRA_SECONDS),
  extendedUntil: yup.date().nullable(),
  extraAttempts: yup.number().integer().min(0).max(MAX_EXTRA_ATTEMPTS),
  reason: yup.string().trim().min(1).max(2000),
};

export class CreateExamOverrideDto {
  studentId: string;
  extraSeconds: number;
  extendedUntil: Date | null;
  extraAttempts: number;
  reason: string;
}

export const createExamOverrideSchema: yup.ObjectSchema<CreateExamOverrideDto> =
  yup
    .object({
      studentId: yup.string().required().uuid('Invalid id'),
      extraSeconds: overrideFields.extraSeconds.default(0),
      extendedUntil: overrideFields.extendedUntil.default(null),
      extraAttempts: overrideFields.extraAttempts.default(0),
      reason: overrideFields.reason.required(),
    })
    .noUnknown()
    .test(
      'gives-something',
      'give extra time, a later closing date or extra attempts',
      ({ extraSeconds, extendedUntil, extraAttempts }) =>
        extraSeconds > 0 || extendedUntil !== null || extraAttempts > 0,
    );

export class UpdateExamOverrideDto {
  extraSeconds?: number;
  extendedUntil?: Date | null;
  extraAttempts?: number;
  reason?: string;
}

export const updateExamOverrideSchema: yup.ObjectSchema<UpdateExamOverrideDto> =
  yup.object(overrideFields).noUnknown();
