import { ConflictException, Injectable } from '@nestjs/common';
import {
  type EntityManager,
  type EntityTarget,
  type FindOptionsWhere,
  Not,
} from 'typeorm';
import { Role } from '../common/constants/role.js';
import type { LoggedInUser } from '../common/decorators/currentUser.decorator.js';
import type { Transaction } from '../common/transaction/transaction.service.js';
import { hasMinimumRole } from '../common/utils/hasMinimumRole.js';
import { pickDefined } from '../common/utils/pickDefined.js';
import { UpdateCourseDto } from './dto/updateCourse.dto.js';
import { Course, CourseStatus } from './entity/course.entity.js';
import {
  CourseRevision,
  RevisionStatus,
} from './entity/courseRevision.entity.js';
import { RevisionAction, type RevisionItem } from './entity/revisionItem.js';

const LIVE_STATUSES = [CourseStatus.Approved, CourseStatus.Unpublished];

export type RevisionItemChange<Content extends object> = {
  courseId: string;
  // The id of a live item, or of a new item that is only in the revision.
  // Empty to add a new item.
  itemId: string | null;
  changes: Partial<Content>;
};

// Keeps a teacher's changes to a live course apart until an admin approves them
@Injectable()
export class CourseRevisionService {
  needsRevision(course: Course, user: LoggedInUser): boolean {
    const isLive = LIVE_STATUSES.includes(course.status);

    return isLive && !hasMinimumRole(user.role, Role.Admin);
  }

  async saveCourseChanges(
    courseId: string,
    changes: UpdateCourseDto,
    manager: EntityManager,
  ): Promise<CourseRevision> {
    const revision = await this.findOrCreateEditableRevision(courseId, manager);
    revision.title = changes.title ?? revision.title;
    revision.description = changes.description ?? revision.description;
    revision.thumbnailUrl = changes.thumbnailUrl ?? revision.thumbnailUrl;
    revision.category = changes.category ?? revision.category;
    revision.level = changes.level ?? revision.level;
    revision.price = changes.price ?? revision.price;

    return manager.save(revision);
  }

  async saveItem<Content extends object>(
    itemEntity: EntityTarget<RevisionItem<Content>>,
    change: RevisionItemChange<Content>,
    { manager }: Transaction,
  ): Promise<RevisionItem<Content>> {
    const revision = await this.findOrCreateEditableRevision(
      change.courseId,
      manager,
    );
    const item =
      (await this.findItemIn(
        itemEntity,
        revision.id,
        change.itemId,
        manager,
      )) ??
      manager.create(itemEntity, {
        revisionId: revision.id,
        targetId: change.itemId,
        content: {},
      } as object);

    item.content = { ...item.content, ...pickDefined(change.changes) };
    // Editing an item that is being restored must not cancel the restore
    if (item.action !== RevisionAction.Restore) {
      item.action = RevisionAction.Save;
    }

    return manager.save(item);
  }

  async removeItem<Content extends object>(
    itemEntity: EntityTarget<RevisionItem<Content>>,
    change: Omit<RevisionItemChange<Content>, 'changes'>,
    transaction: Transaction,
  ): Promise<void> {
    const item = await this.saveItem(
      itemEntity,
      { ...change, changes: {} },
      transaction,
    );

    // A new item was never live, so there is nothing to delete at approval
    if (item.targetId === null) {
      await transaction.manager.remove(item);
      return;
    }

    item.action = RevisionAction.Delete;
    await transaction.manager.save(item);
  }

  async restoreItem<Content extends object>(
    itemEntity: EntityTarget<RevisionItem<Content>>,
    change: Omit<RevisionItemChange<Content>, 'changes'>,
    transaction: Transaction,
  ): Promise<void> {
    const item = await this.saveItem(
      itemEntity,
      { ...change, changes: {} },
      transaction,
    );

    item.action = RevisionAction.Restore;
    await transaction.manager.save(item);
  }

  // Finds the open change of an item, by the id of the live or the new item
  async findOpenItem<Content extends object>(
    itemEntity: EntityTarget<RevisionItem<Content>>,
    itemId: string,
    manager: EntityManager,
  ): Promise<RevisionItem<Content> | null> {
    const isOpen = { revision: { status: Not(RevisionStatus.Approved) } };

    return manager.findOne(itemEntity, {
      where: [
        { id: itemId, ...isOpen },
        { targetId: itemId, ...isOpen },
      ] as FindOptionsWhere<RevisionItem<Content>>[],
      relations: { revision: { course: true } } as object,
    });
  }

  findOpenRevision(
    courseId: string,
    manager: EntityManager,
  ): Promise<CourseRevision | null> {
    return manager.findOneBy(CourseRevision, {
      courseId,
      status: Not(RevisionStatus.Approved),
    });
  }

  private async findOrCreateEditableRevision(
    courseId: string,
    manager: EntityManager,
  ): Promise<CourseRevision> {
    // The lock stops two edits sent together from both creating a revision
    await manager.findOne(Course, {
      where: { id: courseId },
      lock: { mode: 'pessimistic_write' },
    });
    const openRevision = await this.findOpenRevision(courseId, manager);
    if (openRevision?.status === RevisionStatus.Pending) {
      throw new ConflictException(
        'These changes are waiting for an admin and cannot be edited now',
      );
    }

    if (openRevision) {
      return openRevision;
    }

    return manager.save(manager.create(CourseRevision, { courseId }));
  }

  private async findItemIn<Content extends object>(
    itemEntity: EntityTarget<RevisionItem<Content>>,
    revisionId: string,
    itemId: string | null,
    manager: EntityManager,
  ): Promise<RevisionItem<Content> | null> {
    if (itemId === null) {
      return null;
    }

    return manager.findOne(itemEntity, {
      where: [
        { revisionId, id: itemId },
        { revisionId, targetId: itemId },
      ] as FindOptionsWhere<RevisionItem<Content>>[],
    });
  }
}
