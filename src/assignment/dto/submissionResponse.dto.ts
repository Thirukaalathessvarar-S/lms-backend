import type { StoredFile } from '../../storage/storedFile.js';
import {
  AssignmentSubmission,
  SubmissionStatus,
} from '../entity/assignmentSubmission.entity.js';

export class SubmissionResponseDto {
  id: string;
  assignmentId: string;
  studentId: string;
  textAnswer: string | null;
  files: StoredFile[];
  status: SubmissionStatus;
  submittedAt: Date | null;
  isLate: boolean;
  marks: number | null;
  feedback: string | null;
  gradedAt: Date | null;

  static fromEntity(submission: AssignmentSubmission): SubmissionResponseDto {
    return {
      id: submission.id,
      assignmentId: submission.assignmentId,
      studentId: submission.studentId,
      textAnswer: submission.textAnswer,
      files: submission.files,
      status: submission.status,
      submittedAt: submission.submittedAt,
      isLate: submission.isLate,
      marks: submission.marks,
      feedback: submission.feedback,
      gradedAt: submission.gradedAt,
    };
  }

  // The student learns the marks only when the teacher returns the work. Until
  // then a graded answer looks the same, but it can no longer be changed.
  static forStudent(submission: AssignmentSubmission): SubmissionResponseDto {
    const response = SubmissionResponseDto.fromEntity(submission);
    if (submission.status === SubmissionStatus.Returned) {
      return response;
    }

    return { ...response, marks: null, feedback: null, gradedAt: null };
  }
}
