import type {
  CodeSettings,
  FileUploadSettings,
  FillBlankSettings,
  MatchingSettings,
  OrderingSettings,
  QuestionSettings,
} from '../questionSettings.js';
import { CodeLanguage, QuestionType } from '../questionType.js';
import { shuffle } from './shuffle.js';

// The order one student sees. It is saved with the attempt, so the questions
// look the same after a page reload.
export type ShownQuestion = {
  questionId: string;
  optionIds: string[];
  // The shuffled right sides of `matching`, or items of `ordering`
  texts: string[];
};

export type FullQuestion = {
  id: string;
  body: string;
  type: QuestionType;
  settings: QuestionSettings;
  explanation: string | null;
  options: { id: string; body: string; isCorrect: boolean }[];
};

// Short-lived links to the files of a question
export type QuestionLinks = {
  imageUrl?: string;
  csvUrl?: string;
};

export type StudentQuestion = {
  id: string;
  type: QuestionType;
  body: string;
  options: { id: string; body: string }[];
  settings: object;
};

export function createShownQuestions(
  questions: FullQuestion[],
): ShownQuestion[] {
  return shuffle(questions).map((question) => {
    const optionIds = question.options.map((option) => option.id);
    // True always comes first
    const isShuffled = question.type !== QuestionType.TrueFalse;

    return {
      questionId: question.id,
      optionIds: isShuffled ? shuffle(optionIds) : optionIds,
      texts: shuffle(findMovableTexts(question)),
    };
  });
}

// Holds nothing that gives an answer away. Code questions are the exception:
// the student's browser runs the tests, so it needs them.
export function createStudentQuestion(
  question: FullQuestion,
  shownQuestion: ShownQuestion,
  links: QuestionLinks,
): StudentQuestion {
  const options = shownQuestion.optionIds.flatMap((optionId) =>
    question.options
      .filter((option) => option.id === optionId)
      .map((option) => ({ id: option.id, body: option.body })),
  );

  return {
    id: question.id,
    type: question.type,
    body: question.body,
    options,
    settings: createStudentSettings(question, shownQuestion, links),
  };
}

// The reference solution and the correct query stay with the teacher, also
// after the student has submitted
export function hideSolution(question: FullQuestion): QuestionSettings {
  if (question.type !== QuestionType.Code) {
    return question.settings;
  }

  const settings = question.settings as CodeSettings;
  if (settings.language === CodeLanguage.Sql) {
    return { ...settings, correctQuery: '' };
  }

  return { ...settings, referenceSolution: '' };
}

function findMovableTexts(question: FullQuestion): string[] {
  if (question.type === QuestionType.Matching) {
    const { pairs } = question.settings as MatchingSettings;

    return pairs.map((pair) => pair.right);
  }
  if (question.type === QuestionType.Ordering) {
    return (question.settings as OrderingSettings).items;
  }

  return [];
}

function createStudentSettings(
  question: FullQuestion,
  shownQuestion: ShownQuestion,
  links: QuestionLinks,
): object {
  switch (question.type) {
    case QuestionType.FillBlank: {
      const { blanks } = question.settings as FillBlankSettings;

      return { blankCount: blanks.length };
    }
    case QuestionType.Matching: {
      const { pairs } = question.settings as MatchingSettings;

      return {
        lefts: pairs.map((pair) => pair.left),
        rights: shownQuestion.texts,
      };
    }
    case QuestionType.Ordering:
      return { items: shownQuestion.texts };
    case QuestionType.Hotspot:
      return { imageUrl: links.imageUrl };
    case QuestionType.Code:
      return createStudentCodeSettings(
        question.settings as CodeSettings,
        links,
      );
    case QuestionType.FileUpload: {
      const { allowedFileTypes, maxFileSizeBytes } =
        question.settings as FileUploadSettings;

      return { allowedFileTypes, maxFileSizeBytes };
    }
    default:
      return {};
  }
}

function createStudentCodeSettings(
  settings: CodeSettings,
  links: QuestionLinks,
): object {
  if (settings.language === CodeLanguage.Sql) {
    return {
      language: settings.language,
      starterCode: settings.starterCode,
      sampleDatabase: settings.sampleDatabase,
      csvUrl: links.csvUrl,
      expectedRows: settings.expectedRows,
      isOrderImportant: settings.isOrderImportant,
    };
  }

  return {
    language: settings.language,
    starterCode: settings.starterCode,
    testCases: settings.testCases,
  };
}
