import { Injectable } from '@nestjs/common';
import { In } from 'typeorm';
import type { Transaction } from '../common/transaction/transaction.service.js';
import type { CourseRevision } from '../course/entity/courseRevision.entity.js';
import { RevisionAction } from '../course/entity/revisionItem.js';
import { QuestionSetService } from '../question/questionSet.service.js';
import { Exam } from './entity/exam.entity.js';
import {
  type ExamContent,
  ExamRevision,
} from './entity/examRevision.entity.js';
import { ExamChangeService, listExamFields } from './examChange.service.js';
import { EXAM_TABLES } from './examTables.js';
import { checkExam } from './utils/checkExam.js';

// Makes the exam changes of an approved revision live
@Injectable()
export class ExamRevisionService {
  constructor(
    private readonly examChangeService: ExamChangeService,
    private readonly questionSetService: QuestionSetService,
  ) {}

  async applyRevision(
    revision: CourseRevision,
    transaction: Transaction,
  ): Promise<void> {
    const { manager } = transaction;
    const items = await manager.findBy(ExamRevision, {
      revisionId: revision.id,
    });
    const liveExams = await manager.find(Exam, {
      where: { id: In(items.flatMap((item) => item.targetId ?? [])) },
      withDeleted: true,
    });

    for (const item of items) {
      const liveExam = liveExams.find((exam) => exam.id === item.targetId);
      if (liveExam) {
        await this.applyChange(item, liveExam, transaction);
        continue;
      }

      await this.examChangeService.addExam(
        { id: item.id, courseId: revision.courseId },
        // A new item has every field
        item.content as ExamContent,
        transaction,
      );
    }
  }

  private async applyChange(
    item: ExamRevision,
    exam: Exam,
    transaction: Transaction,
  ): Promise<void> {
    if (item.action === RevisionAction.Delete) {
      await this.examChangeService.removeExam(exam, transaction);
      return;
    }
    if (item.action === RevisionAction.Restore) {
      await this.examChangeService.restoreExam(exam, transaction);
      exam.deletedAt = null;
    }

    // An admin may have deleted it in the meantime
    const isDeleted = exam.deletedAt !== null;
    if (!isDeleted) {
      await this.checkWholeExam(item, exam, transaction);
      await this.examChangeService.updateExam(exam, item.content, transaction);
    }
  }

  // An admin may have changed a field that the teacher's change depends on
  private async checkWholeExam(
    item: ExamRevision,
    exam: Exam,
    { manager }: Transaction,
  ): Promise<void> {
    const liveQuestions = await this.questionSetService.findQuestions(
      EXAM_TABLES,
      exam.id,
      manager,
    );
    checkExam({
      ...listExamFields(exam),
      questions: liveQuestions.map((question) =>
        this.questionSetService.createContent(question),
      ),
      ...item.content,
    } as ExamContent);
  }
}
