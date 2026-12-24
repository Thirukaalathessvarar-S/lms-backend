import { ConflictException, Injectable } from '@nestjs/common';
import { type EntityManager, In } from 'typeorm';
import { AppEventName } from '../common/event/appEvent.js';
import type { Transaction } from '../common/transaction/transaction.service.js';
import type { CourseRevision } from '../course/entity/courseRevision.entity.js';
import { RevisionAction } from '../course/entity/revisionItem.js';
import { Lesson, LessonType } from './entity/lesson.entity.js';
import { LessonRevision } from './entity/lessonRevision.entity.js';
import { LessonProgressService } from './lessonProgress.service.js';

// Makes the lesson changes of an approved revision live
@Injectable()
export class LessonRevisionService {
  constructor(private readonly lessonProgressService: LessonProgressService) {}

  // A live class may have taken a place since the teacher made the changes
  async checkOrders(
    revision: CourseRevision,
    manager: EntityManager,
  ): Promise<void> {
    const items = await this.findItems(revision, manager);
    const liveLessons = await manager.findBy(Lesson, {
      courseId: revision.courseId,
    });
    const orders = new Map(
      liveLessons.map((lesson) => [lesson.id, lesson.order]),
    );
    for (const item of items) {
      const lessonId = item.targetId ?? item.id;
      if (item.action === RevisionAction.Delete) {
        orders.delete(lessonId);
      } else if (item.content.order !== undefined) {
        orders.set(lessonId, item.content.order);
      }
    }

    if (new Set(orders.values()).size !== orders.size) {
      throw new ConflictException(
        'Two lessons would have the same place in the course',
      );
    }
  }

  async applyRevision(
    revision: CourseRevision,
    transaction: Transaction,
  ): Promise<void> {
    const { manager } = transaction;
    const items = await this.findItems(revision, manager);
    const removedIds = items
      .filter((item) => item.action === RevisionAction.Delete)
      .flatMap((item) => item.targetId ?? []);
    if (removedIds.length > 0) {
      await manager.softDelete(Lesson, removedIds);
    }

    const savedItems = items.filter(
      (item) => item.action === RevisionAction.Save,
    );
    await this.updateLessons(savedItems, manager);
    await this.addLessons(savedItems, revision, transaction);
  }

  private findItems(
    revision: CourseRevision,
    manager: EntityManager,
  ): Promise<LessonRevision[]> {
    return manager.findBy(LessonRevision, { revisionId: revision.id });
  }

  private async updateLessons(
    items: LessonRevision[],
    manager: EntityManager,
  ): Promise<void> {
    const lessons = await manager.findBy(Lesson, {
      id: In(items.flatMap((item) => item.targetId ?? [])),
    });
    await this.freeOrders(lessons, manager);

    const newVideoIds: string[] = [];
    for (const lesson of lessons) {
      const content = items.find(
        (item) => item.targetId === lesson.id,
      )?.content;
      if (content?.videoUrl && content.videoUrl !== lesson.videoUrl) {
        newVideoIds.push(lesson.id);
      }
      Object.assign(lesson, content);
    }

    await manager.upsert(Lesson, lessons, ['id']);
    await this.lessonProgressService.restartUnfinished(newVideoIds, manager);
  }

  // Two lessons can swap places only when neither blocks the other one
  private async freeOrders(
    lessons: Lesson[],
    manager: EntityManager,
  ): Promise<void> {
    await manager.update(
      Lesson,
      { id: In(lessons.map((lesson) => lesson.id)) },
      { order: () => '-"order"' },
    );
  }

  private async addLessons(
    items: LessonRevision[],
    revision: CourseRevision,
    { manager, addEvent }: Transaction,
  ): Promise<void> {
    const newLessons = items
      .filter((item) => item.targetId === null)
      .map((item) =>
        manager.create(Lesson, {
          ...item.content,
          id: item.id,
          courseId: revision.courseId,
          type: LessonType.Video,
        }),
      );
    if (newLessons.length === 0) {
      return;
    }

    await manager.insert(Lesson, newLessons);
    for (const lesson of newLessons) {
      addEvent({
        name: AppEventName.LessonAdded,
        recipients: { studentsOfCourseId: revision.courseId },
        details: { itemTitle: lesson.title },
        link: `/courses/${revision.courseId}`,
      });
    }
  }
}
