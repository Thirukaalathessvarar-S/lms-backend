import { ConflictException } from '@nestjs/common';
import type { AssignmentRevisionService } from '../assignment/assignmentRevision.service.js';
import { AppEventName } from '../common/event/appEvent.js';
import { createTestTransaction } from '../common/transaction/createTestTransaction.js';
import type { CompletionService } from '../completion/completion.service.js';
import { Course, CourseStatus } from '../course/entity/course.entity.js';
import { RevisionStatus } from '../course/entity/courseRevision.entity.js';
import type { ExamRevisionService } from '../exam/examRevision.service.js';
import type { LessonRevisionService } from '../lesson/lessonRevision.service.js';
import type { QuizRevisionService } from '../quiz/quizRevision.service.js';
import { RevisionApprovalService } from './revisionApproval.service.js';

function createServiceWith(status: RevisionStatus) {
  const course = {
    title: 'Old title',
    price: 0,
    status: CourseStatus.Unpublished,
    teacherId: 'teacher-1',
  };
  const revision = {
    id: 'revision-1',
    status,
    title: 'New title',
    price: null,
  };
  const { transactionService, events } = createTestTransaction({
    findOneBy: async () => revision,
    findOne: async (entity: unknown) => (entity === Course ? course : null),
    save: vi.fn(),
  });
  const part = { applyRevision: vi.fn(), checkOrders: vi.fn() };
  const revisionApprovalService = new RevisionApprovalService(
    transactionService,
    part as unknown as LessonRevisionService,
    part as unknown as QuizRevisionService,
    part as unknown as AssignmentRevisionService,
    part as unknown as ExamRevisionService,
    { updateAllStudents: vi.fn() } as unknown as CompletionService,
  );

  return { revisionApprovalService, course, revision, part, events };
}

describe('RevisionApprovalService', () => {
  it('changes only the fields the teacher changed', async () => {
    const { revisionApprovalService, course, part } = createServiceWith(
      RevisionStatus.Pending,
    );

    await revisionApprovalService.approveRevision('revision-1', 'admin-1');

    expect(course).toMatchObject({ title: 'New title', price: 0 });
    // Lessons, quizzes, assignments and exams
    expect(part.applyRevision).toHaveBeenCalledTimes(4);
  });

  it('leaves an unpublished course unpublished', async () => {
    const { revisionApprovalService, course } = createServiceWith(
      RevisionStatus.Pending,
    );

    await revisionApprovalService.approveRevision('revision-1', 'admin-1');

    expect(course.status).toBe(CourseStatus.Unpublished);
  });

  it('reviews only submitted changes', async () => {
    const { revisionApprovalService } = createServiceWith(RevisionStatus.Draft);

    await expect(
      revisionApprovalService.approveRevision('revision-1', 'admin-1'),
    ).rejects.toThrow(ConflictException);
  });

  it('changes nothing in the course when it is rejected', async () => {
    const { revisionApprovalService, course, revision, events } =
      createServiceWith(RevisionStatus.Pending);

    await revisionApprovalService.rejectRevision(
      'revision-1',
      'Too short',
      'admin-1',
    );

    expect(course.title).toBe('Old title');
    expect(revision.status).toBe(RevisionStatus.Rejected);
    expect(events[0]).toMatchObject({
      name: AppEventName.CourseRevisionRejected,
      details: { reason: 'Too short' },
    });
  });
});
