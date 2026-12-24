import { Injectable } from '@nestjs/common';
import { AppEventName } from '../common/event/appEvent.js';
import type { Transaction } from '../common/transaction/transaction.service.js';
import { pickDefined } from '../common/utils/pickDefined.js';
import { CompletionService } from '../completion/completion.service.js';
import type { QuestionContent } from '../question/questionContent.js';
import { QuestionSetService } from '../question/questionSet.service.js';
import { Exam } from './entity/exam.entity.js';
import type { ExamContent } from './entity/examRevision.entity.js';
import { EXAM_TABLES } from './examTables.js';

// Changes live exams: at once for an admin, or when a revision is approved
@Injectable()
export class ExamChangeService {
  constructor(
    private readonly questionSetService: QuestionSetService,
    private readonly completionService: CompletionService,
  ) {}

  async addExam(
    exam: { id: string | undefined; courseId: string },
    content: ExamContent,
    transaction: Transaction,
  ): Promise<string> {
    const { manager } = transaction;
    const newExam = manager.create(Exam, {
      ...listExamFields(content),
      id: exam.id,
      courseId: exam.courseId,
    });
    // `insert`, because `save` would look for a row that has this id
    await manager.insert(Exam, newExam);
    await this.saveQuestions(newExam.id, content.questions, transaction);
    if (newExam.isPublished) {
      this.tellStudents(newExam, transaction);
    }
    // Students who are ready for the exam get it at once
    await this.completionService.updateAllStudents(exam.courseId, transaction);

    return newExam.id;
  }

  async updateExam(
    exam: Exam,
    changes: Partial<ExamContent>,
    transaction: Transaction,
  ): Promise<void> {
    const wasPublished = exam.isPublished;
    Object.assign(exam, listExamFields(changes));
    await transaction.manager.save(exam);
    if (changes.questions) {
      await this.saveQuestions(exam.id, changes.questions, transaction);
    }
    if (!wasPublished && exam.isPublished) {
      this.tellStudents(exam, transaction);
    }
    // An exam that became optional may have been the last thing to do
    await this.completionService.updateAllStudents(exam.courseId, transaction);
  }

  // The questions stay as they are, so the exam can be restored
  async removeExam(exam: Exam, transaction: Transaction): Promise<void> {
    await transaction.manager.softDelete(Exam, exam.id);
    await this.completionService.updateAllStudents(exam.courseId, transaction);
  }

  async restoreExam(exam: Exam, transaction: Transaction): Promise<void> {
    await transaction.manager.restore(Exam, exam.id);
    await this.completionService.updateAllStudents(exam.courseId, transaction);
  }

  private saveQuestions(
    examId: string,
    questions: QuestionContent[],
    transaction: Transaction,
  ): Promise<void> {
    return this.questionSetService.saveQuestions(
      EXAM_TABLES,
      examId,
      questions,
      transaction,
    );
  }

  private tellStudents(exam: Exam, { addEvent }: Transaction): void {
    addEvent({
      name: AppEventName.ExamPublished,
      recipients: { studentsOfCourseId: exam.courseId },
      details: { itemTitle: exam.title },
      link: `/exams/${exam.id}`,
    });
  }
}

// The columns of the exam itself, without its questions
export function listExamFields(
  content: Partial<ExamContent>,
): Partial<Omit<ExamContent, 'questions'>> {
  return pickDefined({
    title: content.title,
    instructions: content.instructions,
    isPublished: content.isPublished,
    isMandatory: content.isMandatory,
    mode: content.mode,
    windowDays: content.windowDays,
    timeLimitSeconds: content.timeLimitSeconds,
    questionCount: content.questionCount,
    passPercent: content.passPercent,
    maxAttempts: content.maxAttempts,
    retryWaitHours: content.retryWaitHours,
  });
}
