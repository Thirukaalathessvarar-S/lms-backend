import { createTestTransaction } from '../common/transaction/createTestTransaction.js';
import type { QuestionSetService } from '../question/questionSet.service.js';
import { QuestionType } from '../question/questionType.js';
import type { ExamAnswer } from './entity/examAnswer.entity.js';
import {
  type ExamAttempt,
  ExamAttemptStatus,
} from './entity/examAttempt.entity.js';
import { ExamMarkingService } from './examMarking.service.js';

const essay = {
  id: 'essay',
  type: QuestionType.Essay,
  settings: {},
  options: [],
  marks: 6,
};
const singleChoice = {
  id: 'single',
  type: QuestionType.Single,
  settings: {},
  options: [
    { id: 'right', isCorrect: true },
    { id: 'wrong', isCorrect: false },
  ],
  marks: 4,
};
const questions = [essay, singleChoice];

async function closeWith(savedAnswers: Partial<ExamAnswer>[]) {
  let answers: ExamAnswer[] = [];
  const { transaction, events } = createTestTransaction({
    findBy: async () => savedAnswers,
    create: (_entity: unknown, values: object) => ({ ...values }),
    save: async (value: unknown) => {
      answers = Array.isArray(value) ? value : answers;
    },
    find: async () =>
      answers.map((answer) => ({
        ...answer,
        question: questions.find(({ id }) => id === answer.questionId),
      })),
    findOneOrFail: async () => ({ title: 'Final exam' }),
    findOneByOrFail: async () => ({ teacherId: 'teacher-1' }),
  });
  const examMarkingService = new ExamMarkingService({
    findQuestionsOfAttempt: async () => questions,
  } as unknown as QuestionSetService);
  const attempt = {
    id: 'attempt-1',
    pickedOrder: [],
    passPercent: 40,
  } as unknown as ExamAttempt;

  await examMarkingService.closeAttempt(attempt, new Date(), transaction);

  return { attempt, answers, events };
}

describe('ExamMarkingService', () => {
  it('waits for a person when an essay was written', async () => {
    const { attempt, answers } = await closeWith([
      { questionId: 'essay', answer: { text: 'Because' } },
      { questionId: 'single', answer: { optionIds: ['right'] } },
    ]);

    expect(attempt.status).toBe(ExamAttemptStatus.Submitted);
    expect(answers.map((answer) => answer.points)).toEqual([null, 4]);
    expect(attempt.scorePercent).toBe(40);
  });

  it('is fully marked when the essay was left empty', async () => {
    const { attempt, answers } = await closeWith([]);

    expect(attempt.status).toBe(ExamAttemptStatus.Graded);
    expect(answers.map((answer) => answer.points)).toEqual([0, 0]);
    expect(attempt.isPassed).toBe(false);
  });

  it('tells the teacher that an exam is waiting', async () => {
    const { events } = await closeWith([]);

    expect(events[0].recipients.userIds).toEqual(['teacher-1']);
  });
});
