import { BadRequestException, ConflictException } from '@nestjs/common';
import type { Repository } from 'typeorm';
import { Role } from '../common/constants/role.js';
import { createTestTransaction } from '../common/transaction/createTestTransaction.js';
import { CodeLanguage, QuestionType } from '../question/questionType.js';
import type { ExamAnswer } from './entity/examAnswer.entity.js';
import { ExamAttempt, ExamAttemptStatus } from './entity/examAttempt.entity.js';
import type { ExamService } from './exam.service.js';
import type { ExamMarkingService } from './examMarking.service.js';
import { ExamReviewService } from './examReview.service.js';

const teacher = { id: 'teacher-1', role: Role.Teacher };
const codeQuestion = {
  type: QuestionType.Code,
  settings: { language: CodeLanguage.Python, testCases: [{}, {}] },
  marks: 2,
};
const essayQuestion = { type: QuestionType.Essay, settings: {}, marks: 5 };

function createServiceWith(
  question: object,
  status = ExamAttemptStatus.Submitted,
) {
  const answer = {
    id: 'answer-1',
    attemptId: 'attempt-1',
    attempt: {},
    question,
    answer: { code: 'x', passedTests: [true, true] },
    points: 2,
    isFlagged: false,
    reviewedAt: null,
  } as unknown as ExamAnswer;
  const { transactionService } = createTestTransaction({
    findOne: async () => answer,
    findOneOrFail: async (entity: unknown) =>
      entity === ExamAttempt ? { id: 'attempt-1', status } : answer,
    save: vi.fn(),
  });
  const examReviewService = new ExamReviewService(
    {} as Repository<ExamAnswer>,
    transactionService,
    { findStaffExamOrFail: vi.fn() } as unknown as ExamService,
    { updateScore: vi.fn() } as unknown as ExamMarkingService,
  );

  return { examReviewService, answer };
}

describe('ExamReviewService', () => {
  it('accepts a run with the same results as in the browser', async () => {
    const { examReviewService, answer } = createServiceWith(codeQuestion);

    await examReviewService.saveRerun('answer-1', [true, true], teacher);

    expect(answer.rerunPassed).toBe(true);
    expect(answer.isFlagged).toBe(false);
  });

  it('flags a different result and keeps the marks', async () => {
    const { examReviewService, answer } = createServiceWith(codeQuestion);

    await examReviewService.saveRerun('answer-1', [true, false], teacher);

    expect(answer.rerunPassed).toBe(false);
    expect(answer.isFlagged).toBe(true);
    expect(answer.points).toBe(2);
  });

  it('needs a result for every test', async () => {
    const { examReviewService } = createServiceWith(codeQuestion);

    await expect(
      examReviewService.saveRerun('answer-1', [true], teacher),
    ).rejects.toThrow(BadRequestException);
  });

  it('counts taking a flag away as the review', async () => {
    const { examReviewService, answer } = createServiceWith(codeQuestion);
    answer.isFlagged = true;

    await examReviewService.setFlag('answer-1', false, teacher);

    expect(answer.isFlagged).toBe(false);
    expect(answer.reviewedById).toBe(teacher.id);
  });

  it('does not let a teacher change marks the system gave', async () => {
    const { examReviewService } = createServiceWith(codeQuestion);

    await expect(
      examReviewService.markAnswer('answer-1', { points: 1 }, teacher),
    ).rejects.toThrow(ConflictException);
  });

  it('refuses more marks than the question has', async () => {
    const { examReviewService } = createServiceWith(essayQuestion);

    await expect(
      examReviewService.markAnswer('answer-1', { points: 6 }, teacher),
    ).rejects.toThrow(BadRequestException);
  });

  it.each([ExamAttemptStatus.InProgress, ExamAttemptStatus.Published])(
    'does not change the marks of an attempt that is %s',
    async (status) => {
      const { examReviewService } = createServiceWith(essayQuestion, status);

      await expect(
        examReviewService.markAnswer('answer-1', { points: 3 }, teacher),
      ).rejects.toThrow(ConflictException);
    },
  );
});
