import { Injectable } from '@nestjs/common';
import type { EntityManager } from 'typeorm';
import { AppEventName } from '../common/event/appEvent.js';
import type { Transaction } from '../common/transaction/transaction.service.js';
import { CompletionService } from '../completion/completion.service.js';
import { Assignment } from './entity/assignment.entity.js';
import type { AssignmentContent } from './entity/assignmentRevision.entity.js';
import { AssignmentSubmission } from './entity/assignmentSubmission.entity.js';

// Changes live assignments: at once for an admin, or when a revision is approved
@Injectable()
export class AssignmentChangeService {
  constructor(private readonly completionService: CompletionService) {}

  async addAssignment(
    course: { id: string },
    content: AssignmentContent & { id: string | undefined },
    transaction: Transaction,
  ): Promise<Assignment> {
    const { manager } = transaction;
    const assignment = manager.create(Assignment, {
      ...content,
      courseId: course.id,
      dueAt: new Date(content.dueAt),
    });
    // `insert`, because `save` would look for a row that has this id
    await manager.insert(Assignment, assignment);
    if (assignment.isPublished) {
      this.tellStudents(
        AppEventName.AssignmentPublished,
        assignment,
        transaction,
      );
    }

    return assignment;
  }

  async updateAssignment(
    assignment: Assignment,
    changes: Partial<AssignmentContent>,
    transaction: Transaction,
  ): Promise<Assignment> {
    const wasPublished = assignment.isPublished;
    const oldDueAt = assignment.dueAt.getTime();

    Object.assign(assignment, changes);
    assignment.dueAt = new Date(assignment.dueAt);
    const savedAssignment = await transaction.manager.save(assignment);

    const isNewlyPublished = !wasPublished && assignment.isPublished;
    const hasNewDueDate = oldDueAt !== assignment.dueAt.getTime();
    if (isNewlyPublished) {
      this.tellStudents(
        AppEventName.AssignmentPublished,
        savedAssignment,
        transaction,
      );
    } else if (assignment.isPublished && hasNewDueDate) {
      this.tellStudents(
        AppEventName.AssignmentDueDateChanged,
        savedAssignment,
        transaction,
      );
    }
    // Making it optional, or lowering the pass marks, can complete the course
    await this.completionService.updateAllStudents(
      assignment.courseId,
      transaction,
    );

    return savedAssignment;
  }

  async removeAssignment(
    assignmentId: string,
    manager: EntityManager,
  ): Promise<void> {
    await manager.softDelete(AssignmentSubmission, { assignmentId });
    await manager.softDelete(Assignment, assignmentId);
  }

  async restoreAssignment(
    assignmentId: string,
    manager: EntityManager,
  ): Promise<void> {
    await manager.restore(Assignment, assignmentId);
    await manager.restore(AssignmentSubmission, { assignmentId });
  }

  private tellStudents(
    name: AppEventName,
    assignment: Assignment,
    { addEvent }: Transaction,
  ): void {
    addEvent({
      name,
      recipients: { studentsOfCourseId: assignment.courseId },
      details: { itemTitle: assignment.title, time: assignment.dueAt },
      link: `/assignments/${assignment.id}`,
    });
  }
}
