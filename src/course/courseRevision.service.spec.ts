import { ConflictException } from '@nestjs/common';
import { Role } from '../common/constants/role.js';
import { createTestTransaction } from '../common/transaction/createTestTransaction.js';
import { QuizRevision } from '../quiz/entity/quizRevision.entity.js';
import { CourseRevisionService } from './courseRevision.service.js';
import { type Course, CourseStatus } from './entity/course.entity.js';
import {
  type CourseRevision,
  RevisionStatus,
} from './entity/courseRevision.entity.js';
import { RevisionAction, type RevisionItem } from './entity/revisionItem.js';

const teacher = { id: 'teacher-1', role: Role.Teacher };
const admin = { id: 'admin-1', role: Role.Admin };
const courseRevisionService = new CourseRevisionService();

function createManager(
  revision: Partial<CourseRevision> | null,
  item: Partial<RevisionItem<object>> | null = null,
) {
  return {
    findOne: vi.fn(async (entity: unknown) =>
      entity === QuizRevision ? item : {},
    ),
    findOneBy: vi.fn().mockResolvedValue(revision),
    create: vi.fn((_entity, values) => ({ targetId: null, ...values })),
    save: vi.fn(async (first, second) => second ?? first),
    remove: vi.fn(),
  };
}

describe('CourseRevisionService', () => {
  it.each([
    [CourseStatus.Approved, true],
    [CourseStatus.Unpublished, true],
    [CourseStatus.Draft, false],
    [CourseStatus.Rejected, false],
  ])('for a teacher, a %s course needs a revision: %s', (status, expected) => {
    const course = { status } as Course;

    expect(courseRevisionService.needsRevision(course, teacher)).toBe(expected);
  });

  it('lets an admin change a live course at once', () => {
    const course = { status: CourseStatus.Approved } as Course;

    expect(courseRevisionService.needsRevision(course, admin)).toBe(false);
  });

  it('refuses edits while an admin is reviewing', async () => {
    const manager = createManager({ status: RevisionStatus.Pending });
    const { transaction } = createTestTransaction(manager);

    await expect(
      courseRevisionService.saveCourseChanges(
        'course-1',
        { price: 1 },
        transaction.manager,
      ),
    ).rejects.toThrow(ConflictException);
  });

  it('adds a second change of an item to the first one', async () => {
    const item = { content: { title: 'New' }, action: RevisionAction.Save };
    const manager = createManager(
      { id: 'revision-1', status: RevisionStatus.Draft },
      item,
    );
    const { transaction } = createTestTransaction(manager);

    const savedItem = await courseRevisionService.saveItem(
      QuizRevision,
      {
        courseId: 'course-1',
        itemId: 'quiz-1',
        changes: { passPercent: 60 },
      },
      transaction,
    );

    expect(savedItem.content).toEqual({ title: 'New', passPercent: 60 });
  });

  it('drops a new item that is deleted before it was live', async () => {
    const item = { targetId: null, content: {}, action: RevisionAction.Save };
    const manager = createManager(
      { id: 'revision-1', status: RevisionStatus.Draft },
      item,
    );
    const { transaction } = createTestTransaction(manager);

    await courseRevisionService.removeItem(
      QuizRevision,
      { courseId: 'course-1', itemId: 'item-1' },
      transaction,
    );

    expect(manager.remove).toHaveBeenCalledWith(item);
  });
});
