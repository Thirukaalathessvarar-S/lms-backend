import type {
  CodeAnswer,
  FillBlankAnswer,
  HotspotAnswer,
  MatchingAnswer,
  OptionAnswer,
  OrderingAnswer,
  QuestionAnswer,
} from '../questionAnswer.js';
import type {
  CodeSettings,
  FillBlankSettings,
  HotspotSettings,
  MatchingSettings,
  OrderingSettings,
  QuestionSettings,
} from '../questionSettings.js';
import { CodeLanguage, QuestionType } from '../questionType.js';

export type MarkableQuestion = {
  type: QuestionType;
  settings: QuestionSettings;
  options: { id: string; isCorrect: boolean }[];
};

// Returns the share of the marks, from 0 to 1. Empty means a person has to mark
// it. The casts are safe: a schema for the same type checked both the settings
// and the answer before they were saved.
export function markAnswer(
  question: MarkableQuestion,
  answer: QuestionAnswer | null,
): number | null {
  if (answer === null) {
    return 0;
  }

  const { settings } = question;
  switch (question.type) {
    case QuestionType.Single:
    case QuestionType.TrueFalse:
    case QuestionType.Multiple:
      return markOptions(question, answer as OptionAnswer);
    case QuestionType.FillBlank:
      return markBlanks(
        settings as FillBlankSettings,
        answer as FillBlankAnswer,
      );
    case QuestionType.Matching:
      return markMatches(
        settings as MatchingSettings,
        answer as MatchingAnswer,
      );
    case QuestionType.Ordering:
      return markOrder(settings as OrderingSettings, answer as OrderingAnswer);
    case QuestionType.Hotspot:
      return markSpot(settings as HotspotSettings, answer as HotspotAnswer);
    case QuestionType.Code:
      return markCode(settings as CodeSettings, answer as CodeAnswer);
    case QuestionType.Essay:
    case QuestionType.FileUpload:
      return null;
  }
}

export function findTestCount(settings: CodeSettings): number {
  return settings.language === CodeLanguage.Sql ? 1 : settings.testCases.length;
}

export function countPassedTests(
  settings: CodeSettings,
  passedTests: boolean[],
): number {
  return passedTests.slice(0, findTestCount(settings)).filter(Boolean).length;
}

function markOptions(question: MarkableQuestion, answer: OptionAnswer): number {
  const pickedIds = new Set(answer.optionIds);
  const pickedOptions = question.options.filter((option) =>
    pickedIds.has(option.id),
  );
  const correctPicks = pickedOptions.filter(
    (option) => option.isCorrect,
  ).length;
  const wrongPicks = pickedOptions.length - correctPicks;
  if (question.type !== QuestionType.Multiple) {
    return correctPicks === 1 && wrongPicks === 0 ? 1 : 0;
  }

  const correctCount = question.options.filter(
    (option) => option.isCorrect,
  ).length;

  return Math.max(0, (correctPicks - wrongPicks) / correctCount);
}

function markBlanks(
  settings: FillBlankSettings,
  answer: FillBlankAnswer,
): number {
  const rightBlanks = settings.blanks.filter((acceptedAnswers, index) => {
    const blank = simplifyText(answer.blanks[index] ?? '');

    return acceptedAnswers.some((accepted) => simplifyText(accepted) === blank);
  });

  return rightBlanks.length / settings.blanks.length;
}

function simplifyText(text: string): string {
  return text.trim().replace(/\s+/g, ' ').toLowerCase();
}

function markMatches(
  settings: MatchingSettings,
  answer: MatchingAnswer,
): number {
  const rightPairs = settings.pairs.filter(
    (pair, index) => pair.right === answer.matches[index],
  );

  return rightPairs.length / settings.pairs.length;
}

function markOrder(settings: OrderingSettings, answer: OrderingAnswer): number {
  const rightItems = settings.items.filter(
    (text, index) => text === answer.items[index],
  );

  return rightItems.length / settings.items.length;
}

function markSpot(settings: HotspotSettings, answer: HotspotAnswer): number {
  const { leftPercent, topPercent, widthPercent, heightPercent } =
    settings.area;
  const isInsideWidth =
    answer.xPercent >= leftPercent &&
    answer.xPercent <= leftPercent + widthPercent;
  const isInsideHeight =
    answer.yPercent >= topPercent &&
    answer.yPercent <= topPercent + heightPercent;

  return isInsideWidth && isInsideHeight ? 1 : 0;
}

function markCode(settings: CodeSettings, answer: CodeAnswer): number {
  return (
    countPassedTests(settings, answer.passedTests) / findTestCount(settings)
  );
}
