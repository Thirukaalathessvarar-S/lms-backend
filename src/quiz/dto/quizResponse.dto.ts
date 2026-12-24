import type { QuestionContent } from '../../question/questionContent.js';
import { Quiz, QuizType } from '../entity/quiz.entity.js';
import type { QuizContent } from '../entity/quizRevision.entity.js';

export class QuizResponseDto {
  id: string;
  lessonId: string;
  title: string;
  type: QuizType;
  timeLimitSeconds: number | null;
  passPercent: number;
  isRequired: boolean;
  // Only for the staff of the course, because it holds the correct answers
  questions?: QuestionContent[];
  // Set when these values wait for approval and are not live yet
  revisionId: string | null;

  static fromEntity(quiz: Quiz): QuizResponseDto {
    return {
      id: quiz.id,
      lessonId: quiz.lessonId,
      title: quiz.title,
      type: quiz.type,
      timeLimitSeconds: quiz.timeLimitSeconds,
      passPercent: quiz.passPercent,
      isRequired: quiz.isRequired,
      revisionId: null,
    };
  }

  static fromContent(
    quizId: string,
    content: QuizContent,
    revisionId: string | null,
  ): QuizResponseDto {
    return { ...content, id: quizId, revisionId };
  }
}
