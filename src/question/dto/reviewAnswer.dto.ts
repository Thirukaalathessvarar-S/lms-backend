import type { AnswerColumns } from '../entity/answerColumns.js';
import type { QuestionAnswer } from '../questionAnswer.js';
import type { QuestionSettings } from '../questionSettings.js';
import type { QuestionType } from '../questionType.js';

// What the staff of the course sees of an answer, with the flag and the penalty
export class ReviewAnswerDto {
  id: string;
  attemptId: string;
  studentId: string;
  questionId: string;
  questionBody: string;
  questionType: QuestionType;
  questionSettings: QuestionSettings;
  answer: QuestionAnswer | null;
  points: number | null;
  isFlagged: boolean;
  suggestedPenaltyPoints: number | null;
  suggestedReason: string | null;
  suggestedById: string | null;
  penaltyPoints: number | null;
  penaltyReason: string | null;
  penalisedById: string | null;
  penalisedAt: Date | null;

  // Needs the attempt and question relations to be loaded
  static fromEntity(
    answer: AnswerColumns & {
      attempt: { studentId: string };
      question: {
        body: string;
        type: QuestionType;
        settings: QuestionSettings;
      };
    },
  ): ReviewAnswerDto {
    return {
      id: answer.id,
      attemptId: answer.attemptId,
      studentId: answer.attempt.studentId,
      questionId: answer.questionId,
      questionBody: answer.question.body,
      questionType: answer.question.type,
      questionSettings: answer.question.settings,
      answer: answer.answer,
      points: answer.points,
      isFlagged: answer.isFlagged,
      suggestedPenaltyPoints: answer.suggestedPenaltyPoints,
      suggestedReason: answer.suggestedReason,
      suggestedById: answer.suggestedById,
      penaltyPoints: answer.penaltyPoints,
      penaltyReason: answer.penaltyReason,
      penalisedById: answer.penalisedById,
      penalisedAt: answer.penalisedAt,
    };
  }
}
