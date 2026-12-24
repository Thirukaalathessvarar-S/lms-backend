import { isDeepStrictEqual } from 'node:util';
import { Injectable } from '@nestjs/common';
import {
  type DeepPartial,
  type EntityManager,
  type EntityTarget,
  type FindOptionsWhere,
  In,
} from 'typeorm';
import type { Transaction } from '../common/transaction/transaction.service.js';
import type { OptionColumns } from './entity/optionColumns.js';
import type { QuestionColumns } from './entity/questionColumns.js';
import type { QuestionContent } from './questionContent.js';
import { QuestionFileService } from './questionFile.service.js';

// The tables of a quiz, or those of an exam
export type QuestionTables<Question extends QuestionColumns> = {
  question: EntityTarget<Question>;
  option: EntityTarget<OptionColumns>;
};

export type QuestionWithOptions<Question extends QuestionColumns> = Question & {
  options: OptionColumns[];
};

@Injectable()
export class QuestionSetService {
  constructor(private readonly questionFileService: QuestionFileService) {}

  async findQuestions<Question extends QuestionColumns>(
    tables: QuestionTables<Question>,
    parentId: string,
    manager: EntityManager,
  ): Promise<QuestionWithOptions<Question>[]> {
    const questions = await manager.find(tables.question, {
      where: { parentId } as FindOptionsWhere<Question>,
      order: { position: 'ASC' } as object,
    });

    return this.addOptions(tables, questions, manager);
  }

  // Also finds questions that were changed or deleted since the attempt started
  async findQuestionsOfAttempt<Question extends QuestionColumns>(
    tables: QuestionTables<Question>,
    questionIds: string[],
    manager: EntityManager,
  ): Promise<QuestionWithOptions<Question>[]> {
    const questions = await manager.find(tables.question, {
      where: { id: In(questionIds) } as FindOptionsWhere<Question>,
      withDeleted: true,
    });
    const questionsWithOptions = await this.addOptions(
      tables,
      questions,
      manager,
    );

    return questionsWithOptions.toSorted(
      (first, second) =>
        questionIds.indexOf(first.id) - questionIds.indexOf(second.id),
    );
  }

  // Checks the files of new and changed questions. The others were checked when
  // they were saved.
  async checkFiles(
    courseId: string,
    contents: QuestionContent[],
    savedContents: QuestionContent[],
  ): Promise<void> {
    const changedContents = contents.filter(
      (content) =>
        !savedContents.some((saved) => isSameContent(saved, content)),
    );
    for (const content of changedContents) {
      await this.questionFileService.checkFiles(courseId, content.settings);
    }
  }

  // Makes the live questions equal to `contents`
  async saveQuestions<Question extends QuestionColumns>(
    tables: QuestionTables<Question>,
    parentId: string,
    contents: QuestionContent[],
    { manager }: Transaction,
  ): Promise<void> {
    const liveQuestions = await this.findQuestions(tables, parentId, manager);
    const liveContents = liveQuestions.map((question) =>
      this.createContent(question),
    );
    const isUnchanged = (content: QuestionContent) =>
      liveContents.some((live) => isSameContent(live, content));

    const keptIds = contents.filter(isUnchanged).map((content) => content.id);
    const oldIds = liveQuestions
      .map((question) => question.id)
      .filter((id) => !keptIds.includes(id));
    if (oldIds.length > 0) {
      await manager.softDelete(tables.option, { questionId: In(oldIds) });
      await manager.softDelete(tables.question, oldIds);
    }

    for (const [position, content] of contents.entries()) {
      if (content.id && keptIds.includes(content.id)) {
        await manager.update(tables.question, content.id, {
          position,
        } as object);
        continue;
      }

      await this.addQuestion(tables, { parentId, position, content }, manager);
    }
  }

  createContent(
    question: QuestionColumns & { options: OptionColumns[]; marks?: number },
  ): QuestionContent {
    return {
      id: question.id,
      body: question.body,
      type: question.type,
      settings: question.settings,
      explanation: question.explanation,
      options: question.options.map((option) => ({
        body: option.body,
        isCorrect: option.isCorrect,
      })),
      marks: question.marks ?? 1,
    };
  }

  private async addOptions<Question extends QuestionColumns>(
    tables: QuestionTables<Question>,
    questions: Question[],
    manager: EntityManager,
  ): Promise<QuestionWithOptions<Question>[]> {
    const options = await manager.find(tables.option, {
      where: { questionId: In(questions.map((question) => question.id)) },
      order: { position: 'ASC' },
      withDeleted: true,
    });

    return questions.map((question) =>
      Object.assign(question, {
        options: options.filter((option) => option.questionId === question.id),
      }),
    );
  }

  private async addQuestion<Question extends QuestionColumns>(
    tables: QuestionTables<Question>,
    newQuestion: {
      parentId: string;
      position: number;
      content: QuestionContent;
    },
    manager: EntityManager,
  ): Promise<void> {
    const { parentId, position, content } = newQuestion;
    const question = manager.create(tables.question, {
      parentId,
      position,
      body: content.body,
      type: content.type,
      settings: content.settings,
      explanation: content.explanation,
      marks: content.marks,
    } as unknown as DeepPartial<Question>);
    const savedQuestion = await manager.save(question);
    const options = content.options.map((option, index) =>
      manager.create(tables.option, {
        questionId: savedQuestion.id,
        position: index,
        body: option.body,
        isCorrect: option.isCorrect,
      }),
    );

    await manager.save(options);
  }
}

// The saved content went through JSON, which drops empty fields
function isSameContent(saved: QuestionContent, content: QuestionContent) {
  const contentAsSaved: unknown = JSON.parse(JSON.stringify(content));

  return isDeepStrictEqual(saved, contentAsSaved);
}
