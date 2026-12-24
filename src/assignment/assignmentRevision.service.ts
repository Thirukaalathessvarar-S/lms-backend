import { Injectable } from '@nestjs/common';
import { In } from 'typeorm';
import type { Transaction } from '../common/transaction/transaction.service.js';
import type { CourseRevision } from '../course/entity/courseRevision.entity.js';
import { RevisionAction } from '../course/entity/revisionItem.js';
import { Lesson } from '../lesson/entity/lesson.entity.js';
import { AssignmentChangeService } from './assignmentChange.service.js';
import { Assignment } from './entity/assignment.entity.js';
import {
  type AssignmentContent,
  AssignmentRevision,
} from './entity/assignmentRevision.entity.js';
import { checkAssignment } from './utils/checkAssignment.js';

// Makes the assignment changes of an approved revision live
@Injectable()
export class AssignmentRevisionService {
  constructor(
    private readonly assignmentChangeService: AssignmentChangeService,
  ) {}

  async applyRevision(
    revision: CourseRevision,
    transaction: Transaction,
  ): Promise<void> {
    const { manager } = transaction;
    const items = await manager.findBy(AssignmentRevision, {
      revisionId: revision.id,
    });
    const liveAssignments = await manager.find(Assignment, {
      where: { id: In(items.flatMap((item) => item.targetId ?? [])) },
      withDeleted: true,
    });
    const liveLessons = await manager.find(Lesson, {
      select: { id: true },
      where: { courseId: revision.courseId },
    });
    const liveLessonIds = liveLessons.map((lesson) => lesson.id);

    for (const item of items) {
      item.content = this.dropMissingLessons(item.content, liveLessonIds);
      const live = liveAssignments.find(({ id }) => id === item.targetId);
      await this.applyItem(item, live, { revision, transaction });
    }
  }

  // A linked lesson can be removed before the revision is approved
  private dropMissingLessons(
    content: Partial<AssignmentContent>,
    liveLessonIds: string[],
  ): Partial<AssignmentContent> {
    const { lessonId, unlockLessonId } = content;

    return {
      ...content,
      ...(lessonId && !liveLessonIds.includes(lessonId)
        ? { lessonId: null }
        : {}),
      ...(unlockLessonId && !liveLessonIds.includes(unlockLessonId)
        ? { unlockLessonId: null }
        : {}),
    };
  }

  private async applyItem(
    item: AssignmentRevision,
    live: Assignment | undefined,
    context: { revision: CourseRevision; transaction: Transaction },
  ): Promise<void> {
    const { revision, transaction } = context;
    const { manager } = transaction;
    if (!live) {
      await this.assignmentChangeService.addAssignment(
        { id: revision.courseId },
        // A new item has every field
        { ...(item.content as AssignmentContent), id: item.id },
        transaction,
      );
      return;
    }

    if (item.action === RevisionAction.Delete) {
      await this.assignmentChangeService.removeAssignment(live.id, manager);
      return;
    }
    if (item.action === RevisionAction.Restore) {
      await this.assignmentChangeService.restoreAssignment(live.id, manager);
      live.deletedAt = null;
    }

    // An admin may have deleted it, or changed a field it is checked against
    const isDeleted = live.deletedAt !== null;
    if (!isDeleted) {
      checkAssignment({ ...live, ...item.content });
      await this.assignmentChangeService.updateAssignment(
        live,
        item.content,
        transaction,
      );
    }
  }
}
