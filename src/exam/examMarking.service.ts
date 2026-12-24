import { Injectable } from '@nestjs/common';
import type { EntityManager } from 'typeorm';
import { AppEventName } from '../common/event/appEvent.js';
import type { Transaction } from '../common/transaction/transaction.service.js';
import { Course } from '../course/entity/course.entity.js';
import {
  QuestionSetService,
  type QuestionWithOptions,
} from '../question/questionSet.service.js';
import { calculateScore } from '../question/utils/calculateScore.js';
import { markAnswer } from '../question/utils/markAnswer.js';
import { roundPoints } from '../question/utils/roundPoints.js';
import { Exam } from './entity/exam.entity.js';
import { ExamAnswer } from './entity/examAnswer.entity.js';
import { ExamAttempt, ExamAttemptStatus } from './entity/examAttempt.entity.js';
import type { ExamQuestion } from './entity/examQuestion.entity.js';
import { EXAM_TABLES } from './examTables.js';

@Injectable()
export class ExamMarkingService {
  constructor(private readonly questionSetService: QuestionSetService) {}

  findShownQuestions(
    attempt: ExamAttempt,
    manager: EntityManager,
  ): Promise<QuestionWithOptions<ExamQuestion>[]> {
    return this.questionSetService.findQuestionsOfAttempt(
      EXAM_TABLES,
      attempt.pickedOrder.map((shown) => shown.questionId),
      manager,
    );
  }

  // Closes a locked attempt and marks everything that needs no person
  async closeAttempt(
    attempt: ExamAttempt,
    submittedAt: Date,
    transaction: Transaction,
  ): Promise<void> {
    const { manager } = transaction;
    const questions = await this.findShownQuestions(attempt, manager);
    const savedAnswers = await manager.findBy(ExamAnswer, {
      attemptId: attempt.id,
    });
    const answers = questions.map((question) => {
      const answer =
        savedAnswers.find(({ questionId }) => questionId === question.id) ??
        manager.create(ExamAnswer, {
          attemptId: attempt.id,
          questionId: question.id,
          answer: null,
        });
      const share = markAnswer(question, answer.answer);
      answer.points =
        share === null ? null : roundPoints(share * question.marks);

      return answer;
    });
    await manager.save(answers);

    attempt.submittedAt = submittedAt;
    attempt.status = ExamAttemptStatus.Submitted;
    await this.updateScore(attempt, manager);
    await this.tellTeacher(attempt, transaction);
  }

  // Works out the score again from the saved answers
  async updateScore(
    attempt: ExamAttempt,
    manager: EntityManager,
  ): Promise<void> {
    const answers = await manager.find(ExamAnswer, {
      where: { attemptId: attempt.id },
      relations: { question: true },
      withDeleted: true,
    });
    const totalMarks = answers.reduce(
      (total, answer) => total + answer.question.marks,
      0,
    );
    const isFullyMarked = answers.every((answer) => answer.points !== null);

    attempt.scorePercent = calculateScore(answers, totalMarks);
    attempt.isPassed = attempt.scorePercent >= attempt.passPercent;
    if (isFullyMarked && attempt.status === ExamAttemptStatus.Submitted) {
      attempt.status = ExamAttemptStatus.Graded;
    }
    await manager.save(attempt);
  }

  private async tellTeacher(
    attempt: ExamAttempt,
    { manager, addEvent }: Transaction,
  ): Promise<void> {
    const exam = await manager.findOneOrFail(Exam, {
      where: { id: attempt.examId },
      withDeleted: true,
    });
    const course = await manager.findOneByOrFail(Course, { id: exam.courseId });

    addEvent({
      name: AppEventName.ExamGradingNeeded,
      recipients: { userIds: [course.teacherId] },
      details: { itemTitle: exam.title },
      link: `/exam-attempts/${attempt.id}`,
    });
  }
}
