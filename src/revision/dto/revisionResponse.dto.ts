import type { AssignmentContent } from '../../assignment/entity/assignmentRevision.entity.js';
import type { CourseLevel } from '../../course/entity/course.entity.js';
import type { CourseRevision } from '../../course/entity/courseRevision.entity.js';
import type {
  RevisionAction,
  RevisionItem,
} from '../../course/entity/revisionItem.js';
import type { ExamContent } from '../../exam/entity/examRevision.entity.js';
import type { LessonContent } from '../../lesson/entity/lessonRevision.entity.js';
import type { QuizContent } from '../../quiz/entity/quizRevision.entity.js';
import { RevisionSummaryDto } from './revisionSummary.dto.js';

export type CourseChangesDto = {
  title: string | null;
  description: string | null;
  thumbnailUrl: string | null;
  category: string | null;
  level: CourseLevel | null;
  price: number | null;
};

export class RevisionItemDto<Content extends object> {
  // The id of the lesson, quiz, assignment or exam. A new one keeps this id
  // when it goes live.
  id: string;
  isNew: boolean;
  action: RevisionAction;
  // Only the changed fields. A new item has all of them.
  content: Partial<Content>;

  static fromEntity<Content extends object>(
    item: RevisionItem<Content>,
  ): RevisionItemDto<Content> {
    return {
      id: item.targetId ?? item.id,
      isNew: item.targetId === null,
      action: item.action,
      content: item.content,
    };
  }
}

export type RevisionItems = {
  lessons: RevisionItemDto<LessonContent>[];
  quizzes: RevisionItemDto<QuizContent>[];
  assignments: RevisionItemDto<AssignmentContent>[];
  exams: RevisionItemDto<ExamContent>[];
};

export class RevisionResponseDto extends RevisionSummaryDto {
  // An empty field was not changed
  course: CourseChangesDto;
  lessons: RevisionItemDto<LessonContent>[];
  quizzes: RevisionItemDto<QuizContent>[];
  assignments: RevisionItemDto<AssignmentContent>[];
  exams: RevisionItemDto<ExamContent>[];

  // Needs the course relation to be loaded
  static fromRevision(
    revision: CourseRevision,
    items: RevisionItems,
  ): RevisionResponseDto {
    return {
      ...RevisionSummaryDto.fromEntity(revision),
      course: {
        title: revision.title,
        description: revision.description,
        thumbnailUrl: revision.thumbnailUrl,
        category: revision.category,
        level: revision.level,
        price: revision.price,
      },
      ...items,
    };
  }
}
