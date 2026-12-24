export enum QuestionType {
  Single = 'single',
  Multiple = 'multiple',
  TrueFalse = 'true_false',
  FillBlank = 'fill_blank',
  Matching = 'matching',
  Ordering = 'ordering',
  Hotspot = 'hotspot',
  Code = 'code',
  Essay = 'essay',
  FileUpload = 'file_upload',
}

export const QUIZ_QUESTION_TYPES = [
  QuestionType.Single,
  QuestionType.Multiple,
  QuestionType.TrueFalse,
  QuestionType.FillBlank,
  QuestionType.Matching,
  QuestionType.Ordering,
  QuestionType.Hotspot,
  QuestionType.Code,
];

export const EXAM_QUESTION_TYPES = [
  ...QUIZ_QUESTION_TYPES,
  QuestionType.Essay,
  QuestionType.FileUpload,
];

export const OPTION_QUESTION_TYPES = [
  QuestionType.Single,
  QuestionType.Multiple,
  QuestionType.TrueFalse,
];

// A person gives the marks for these
export const HAND_MARKED_TYPES = [QuestionType.Essay, QuestionType.FileUpload];

export enum CodeLanguage {
  Python = 'python',
  JavaScript = 'javascript',
  Sql = 'sql',
}
