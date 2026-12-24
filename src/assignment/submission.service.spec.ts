import { BadRequestException, ConflictException } from '@nestjs/common';
import type { Repository } from 'typeorm';
import { Role } from '../common/constants/role.js';
import { createTestTransaction } from '../common/transaction/createTestTransaction.js';
import type { StorageService } from '../storage/storage.service.js';
import type { AssignmentService } from './assignment.service.js';
import type { Assignment } from './entity/assignment.entity.js';
import {
  type AssignmentSubmission,
  SubmissionStatus,
} from './entity/assignmentSubmission.entity.js';
import { SubmissionService } from './submission.service.js';

const DAY = 24 * 60 * 60 * 1000;
const yesterday = new Date(Date.now() - DAY);
const tomorrow = new Date(Date.now() + DAY);
const student = { id: 'student-1', role: Role.Student };

function createServiceWith(
  assignment: Partial<Assignment>,
  submission: Partial<AssignmentSubmission> | null,
) {
  const openAssignment = {
    id: 'assignment-1',
    dueAt: tomorrow,
    cutOffAt: null,
    allowsText: true,
    allowsFiles: false,
    allowedFileTypes: [],
    course: { teacherId: 'teacher-1' },
    ...assignment,
  };
  const { transactionService } = createTestTransaction({
    findOne: async () =>
      submission && { files: [], isLate: false, ...submission },
    create: (_entity: unknown, values: object) => values,
    save: async (value: unknown) => value,
  });

  return new SubmissionService(
    {} as Repository<AssignmentSubmission>,
    transactionService,
    {
      findAssignmentOrFail: async () => openAssignment,
      checkIsOpenFor: vi.fn(),
    } as unknown as AssignmentService,
    {} as StorageService,
  );
}

const draft = { textAnswer: 'My work', status: SubmissionStatus.Draft };

describe('SubmissionService', () => {
  it('submits a draft on time', async () => {
    const submissionService = createServiceWith({}, draft);

    const submission = await submissionService.submit('assignment-1', student);

    expect(submission.status).toBe(SubmissionStatus.Submitted);
    expect(submission.isLate).toBe(false);
  });

  it('marks work after the due date as late', async () => {
    const submissionService = createServiceWith({ dueAt: yesterday }, draft);

    const submission = await submissionService.submit('assignment-1', student);

    expect(submission.isLate).toBe(true);
  });

  it('takes nothing after the last date', async () => {
    const submissionService = createServiceWith(
      { dueAt: yesterday, cutOffAt: yesterday },
      draft,
    );

    await expect(
      submissionService.submit('assignment-1', student),
    ).rejects.toThrow(ConflictException);
  });

  it('does not submit an empty answer', async () => {
    const submissionService = createServiceWith(
      {},
      { ...draft, textAnswer: null },
    );

    await expect(
      submissionService.submit('assignment-1', student),
    ).rejects.toThrow(BadRequestException);
  });

  it('lets a student change submitted work until it is graded', async () => {
    const answer = { textAnswer: 'Better', files: [] };
    const submitted = createServiceWith(
      {},
      { ...draft, status: SubmissionStatus.Submitted },
    );
    const graded = createServiceWith(
      {},
      { ...draft, status: SubmissionStatus.Graded },
    );

    const submission = await submitted.saveSubmission(
      'assignment-1',
      answer,
      student,
    );

    expect(submission.textAnswer).toBe('Better');
    await expect(
      graded.saveSubmission('assignment-1', answer, student),
    ).rejects.toThrow(ConflictException);
  });
});
