import {
  CourseRevision,
  RevisionStatus,
} from '../../course/entity/courseRevision.entity.js';

export class RevisionSummaryDto {
  id: string;
  courseId: string;
  courseTitle: string;
  status: RevisionStatus;
  reviewNote: string | null;
  createdAt: Date;
  updatedAt: Date;

  // Needs the course relation to be loaded
  static fromEntity(revision: CourseRevision): RevisionSummaryDto {
    return {
      id: revision.id,
      courseId: revision.courseId,
      courseTitle: revision.course.title,
      status: revision.status,
      reviewNote: revision.reviewNote,
      createdAt: revision.createdAt,
      updatedAt: revision.updatedAt,
    };
  }
}
