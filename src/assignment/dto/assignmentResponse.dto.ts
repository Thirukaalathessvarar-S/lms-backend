import type { FileType } from '../../storage/storedFile.js';
import { Assignment } from '../entity/assignment.entity.js';
import type { AssignmentContent } from '../entity/assignmentRevision.entity.js';

export class AssignmentResponseDto {
  id: string;
  courseId: string;
  lessonId: string | null;
  unlockLessonId: string | null;
  title: string;
  instructions: string;
  dueAt: Date | string;
  cutOffAt: Date | string | null;
  isPublished: boolean;
  isRequired: boolean;
  maxMarks: number;
  passMarks: number;
  allowsText: boolean;
  allowsFiles: boolean;
  allowedFileTypes: FileType[];
  maxFileSizeBytes: number;
  // Set when these values wait for approval and are not live yet
  revisionId: string | null;

  static fromEntity(assignment: Assignment): AssignmentResponseDto {
    return {
      id: assignment.id,
      courseId: assignment.courseId,
      lessonId: assignment.lessonId,
      unlockLessonId: assignment.unlockLessonId,
      title: assignment.title,
      instructions: assignment.instructions,
      dueAt: assignment.dueAt,
      cutOffAt: assignment.cutOffAt,
      isPublished: assignment.isPublished,
      isRequired: assignment.isRequired,
      maxMarks: assignment.maxMarks,
      passMarks: assignment.passMarks,
      allowsText: assignment.allowsText,
      allowsFiles: assignment.allowsFiles,
      allowedFileTypes: assignment.allowedFileTypes,
      maxFileSizeBytes: assignment.maxFileSizeBytes,
      revisionId: null,
    };
  }

  static fromContent(
    assignmentId: string,
    content: AssignmentContent,
    revision: { id: string; courseId: string },
  ): AssignmentResponseDto {
    return {
      ...content,
      id: assignmentId,
      courseId: revision.courseId,
      revisionId: revision.id,
    };
  }
}
