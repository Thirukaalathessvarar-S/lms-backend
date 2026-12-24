import type { ObjectLiteral, SelectQueryBuilder } from 'typeorm';
import {
  CodeAnswerQueryDto,
  CodeAnswerSelection,
} from '../dto/codeAnswerQuery.dto.js';
import { QuestionType } from '../questionType.js';

// The query needs the aliases `answer` and `question`
export function selectCodeAnswers<Answer extends ObjectLiteral>(
  query: SelectQueryBuilder<Answer>,
  codeAnswerQuery: CodeAnswerQueryDto,
): Promise<Answer[]> {
  query
    .andWhere('question.type = :type', { type: QuestionType.Code })
    .andWhere('answer.answer IS NOT NULL')
    .orderBy('RANDOM()')
    .limit(codeAnswerQuery.limit);
  if (codeAnswerQuery.selection === CodeAnswerSelection.PassedAll) {
    // TypeORM finds the column name only when a space follows it
    query.andWhere(
      `NOT answer.answer ->'passedTests' @> 'false' AND answer.points > 0`,
    );
  }
  if (codeAnswerQuery.selection === CodeAnswerSelection.Flagged) {
    query.andWhere('answer.isFlagged');
  }

  return query.getMany();
}
