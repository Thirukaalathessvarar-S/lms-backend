import { BadRequestException } from '@nestjs/common';
import type { AssignmentContent } from '../entity/assignmentRevision.entity.js';

// Rules between fields. They are checked on the whole assignment, because an
// update can send only one of the two fields.
export function checkAssignment(content: AssignmentContent): void {
  const { dueAt, cutOffAt, passMarks, maxMarks } = content;
  if (cutOffAt !== null && new Date(cutOffAt) < new Date(dueAt)) {
    throw new BadRequestException('cutOffAt must not be before dueAt');
  }
  if (passMarks > maxMarks) {
    throw new BadRequestException('passMarks must not be above maxMarks');
  }
  if (!content.allowsText && !content.allowsFiles) {
    throw new BadRequestException('Allow text, files or both');
  }
  if (content.allowsFiles && content.allowedFileTypes.length === 0) {
    throw new BadRequestException('Choose at least one file type');
  }
}
