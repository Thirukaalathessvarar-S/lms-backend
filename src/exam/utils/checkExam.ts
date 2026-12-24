import { BadRequestException } from '@nestjs/common';
import { ExamMode } from '../entity/exam.entity.js';
import type { ExamContent } from '../entity/examRevision.entity.js';

// Rules between fields. They are checked on the whole exam, because an update
// can send only one of the two fields.
export function checkExam(content: ExamContent): void {
  if (content.mode === ExamMode.SelfPaced && content.windowDays === null) {
    throw new BadRequestException('A self-paced exam needs windowDays');
  }
  if (content.questionCount > content.questions.length) {
    throw new BadRequestException(
      'questionCount is higher than the number of questions in the pool',
    );
  }
}
