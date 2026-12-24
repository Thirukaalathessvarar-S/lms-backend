import { Injectable } from '@nestjs/common';
import { In } from 'typeorm';
import type { Transaction } from '../common/transaction/transaction.service.js';
import type { CourseRevision } from '../course/entity/courseRevision.entity.js';
import { RevisionAction } from '../course/entity/revisionItem.js';
import { Lesson } from '../lesson/entity/lesson.entity.js';
import { Quiz } from './entity/quiz.entity.js';
import { QuizRevision } from './entity/quizRevision.entity.js';
import { QuizService } from './quiz.service.js';

// Makes the quiz changes of an approved revision live
@Injectable()
export class QuizRevisionService {
  constructor(private readonly quizService: QuizService) {}

  // Runs after the lessons, so quizzes of new lessons find their lesson
  async applyRevision(
    revision: CourseRevision,
    transaction: Transaction,
  ): Promise<void> {
    const { manager } = transaction;
    const items = await manager.findBy(QuizRevision, {
      revisionId: revision.id,
    });
    const liveQuizzes = await manager.findBy(Quiz, {
      id: In(items.flatMap((item) => item.targetId ?? [])),
    });
    const liveLessons = await manager.find(Lesson, {
      select: { id: true },
      where: { courseId: revision.courseId },
    });
    const liveLessonIds = new Set(liveLessons.map((lesson) => lesson.id));

    for (const item of items) {
      const liveQuiz = liveQuizzes.find((quiz) => quiz.id === item.targetId);
      const lessonId = liveQuiz?.lessonId ?? item.content.lessonId;
      // The quiz or its lesson can be gone since the teacher made the change
      const isGone = item.targetId !== null && !liveQuiz;
      if (isGone || !lessonId || !liveLessonIds.has(lessonId)) {
        continue;
      }

      await this.applyItem(item, liveQuiz, transaction);
    }
  }

  private async applyItem(
    item: QuizRevision,
    liveQuiz: Quiz | undefined,
    transaction: Transaction,
  ): Promise<void> {
    const { manager } = transaction;
    const quizId = liveQuiz?.id ?? item.id;
    if (item.action === RevisionAction.Delete) {
      await this.quizService.removeWithQuestions(quizId, transaction);
      return;
    }

    const { questions, ...fields } = item.content;
    if (liveQuiz) {
      await manager.save(Object.assign(liveQuiz, fields));
    } else {
      await manager.insert(Quiz, { ...fields, id: quizId });
    }
    if (questions) {
      await this.quizService.saveQuestions(quizId, questions, transaction);
    }
  }
}
