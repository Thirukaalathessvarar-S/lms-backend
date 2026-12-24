import * as yup from 'yup';
import {
  SubmittedAnswerDto,
  submittedAnswerSchema,
} from '../../question/dto/submittedAnswer.dto.js';

const MAX_ANSWERS = 100;

export class SubmitQuizDto {
  answers: SubmittedAnswerDto[];
}

export const submitQuizSchema: yup.ObjectSchema<SubmitQuizDto> = yup
  .object({
    answers: yup.array().of(submittedAnswerSchema).required().max(MAX_ANSWERS),
  })
  .noUnknown();
