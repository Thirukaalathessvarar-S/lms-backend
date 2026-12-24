import type { AnswerColumns } from '../entity/answerColumns.js';
import type { QuestionAnswer } from '../questionAnswer.js';
import {
  createStudentQuestion,
  type FullQuestion,
  hideSolution,
  type QuestionLinks,
  type ShownQuestion,
  type StudentQuestion,
} from '../utils/shownQuestion.js';

// A question as the student saw it, and nothing that gives the answer away
export type OpenQuestionDto = StudentQuestion & {
  answer: QuestionAnswer | null;
};

// The same question after marking, with the correct answer
export class AnswerResultDto {
  answerId: string;
  question: StudentQuestion;
  answer: QuestionAnswer | null;
  points: number | null;
  correctOptionIds: string[];
  correctSettings: object;
  explanation: string | null;
  penaltyPoints: number | null;
  penaltyReason: string | null;

  static fromEntity(
    answer: AnswerColumns,
    question: FullQuestion,
    shown: { order: ShownQuestion; links: QuestionLinks },
  ): AnswerResultDto {
    return {
      answerId: answer.id,
      question: createStudentQuestion(question, shown.order, shown.links),
      answer: answer.answer,
      points: answer.points,
      correctOptionIds: question.options
        .filter((option) => option.isCorrect)
        .map((option) => option.id),
      correctSettings: hideSolution(question),
      explanation: question.explanation,
      penaltyPoints: answer.penaltyPoints,
      penaltyReason: answer.penaltyReason,
    };
  }
}
