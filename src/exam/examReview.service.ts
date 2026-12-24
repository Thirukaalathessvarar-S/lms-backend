import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { type EntityManager, Repository } from 'typeorm';
import type { LoggedInUser } from '../common/decorators/currentUser.decorator.js';
import { TransactionService } from '../common/transaction/transaction.service.js';
import { CodeAnswerQueryDto } from '../question/dto/codeAnswerQuery.dto.js';
import type { CodeAnswer } from '../question/questionAnswer.js';
import type { CodeSettings } from '../question/questionSettings.js';
import { HAND_MARKED_TYPES, QuestionType } from '../question/questionType.js';
import { findTestCount } from '../question/utils/markAnswer.js';
import { selectCodeAnswers } from '../question/utils/selectCodeAnswers.js';
import { ExamReviewAnswerDto } from './dto/examReviewAnswer.dto.js';
import { MarkExamAnswerDto } from './dto/markExamAnswer.dto.js';
import { ExamAnswer } from './entity/examAnswer.entity.js';
import { ExamAttempt, ExamAttemptStatus } from './entity/examAttempt.entity.js';
import { ExamService } from './exam.service.js';
import { ExamMarkingService } from './examMarking.service.js';

const MAX_ANSWERS_TO_RERUN = 50;
const MARKABLE_STATUSES = [
  ExamAttemptStatus.Submitted,
  ExamAttemptStatus.Graded,
];

// Marks, re-run results and flags on the answers of an exam
@Injectable()
export class ExamReviewService {
  constructor(
    @InjectRepository(ExamAnswer)
    private readonly answerRepository: Repository<ExamAnswer>,
    private readonly transactionService: TransactionService,
    private readonly examService: ExamService,
    private readonly examMarkingService: ExamMarkingService,
  ) {}

  async findCodeAnswers(
    examId: string,
    codeAnswerQuery: CodeAnswerQueryDto,
    user: LoggedInUser,
  ): Promise<ExamReviewAnswerDto[]> {
    await this.checkIsStaff(examId, user);
    const query = this.createAnswerQuery(examId);
    const answers = await selectCodeAnswers(query, codeAnswerQuery);

    return answers.map((answer) => ExamReviewAnswerDto.fromAnswer(answer));
  }

  // The code answers that claim a passed test and were not run again yet. Ask
  // again after each round, until the list is empty.
  async findAnswersToRerun(
    examId: string,
    user: LoggedInUser,
  ): Promise<ExamReviewAnswerDto[]> {
    await this.checkIsStaff(examId, user);
    const answers = await this.createAnswerQuery(examId)
      .andWhere('question.type = :type', { type: QuestionType.Code })
      // TypeORM finds the column name only when a space follows it
      .andWhere(`answer.answer ->'passedTests' @> 'true'`)
      .andWhere('answer.rerunAt IS NULL')
      .orderBy('answer.id')
      .limit(MAX_ANSWERS_TO_RERUN)
      .getMany();

    return answers.map((answer) => ExamReviewAnswerDto.fromAnswer(answer));
  }

  async markAnswer(
    answerId: string,
    markExamAnswerDto: MarkExamAnswerDto,
    user: LoggedInUser,
  ): Promise<ExamReviewAnswerDto> {
    const { points, feedback } = markExamAnswerDto;

    return this.changeAnswer(answerId, user, (answer) => {
      if (points !== undefined) {
        this.checkPoints(answer, points);
        answer.points = points;
      }
      answer.feedback = feedback === undefined ? answer.feedback : feedback;
    });
  }

  // A result that differs from what the student's browser reported is flagged.
  // The marks stay the same.
  async saveRerun(
    answerId: string,
    passedTests: boolean[],
    user: LoggedInUser,
  ): Promise<ExamReviewAnswerDto> {
    return this.changeAnswer(answerId, user, (answer) => {
      this.checkIsCode(answer);
      const settings = answer.question.settings as CodeSettings;
      if (passedTests.length !== findTestCount(settings)) {
        throw new BadRequestException('Send one result for every test');
      }

      const reported = (answer.answer as CodeAnswer | null)?.passedTests ?? [];
      const isSame = passedTests.every(
        (hasPassed, index) => hasPassed === (reported[index] ?? false),
      );
      answer.rerunPassed = isSame;
      answer.rerunAt = new Date();
      if (!isSame) {
        this.flag(answer);
      }
    });
  }

  async setFlag(
    answerId: string,
    isFlagged: boolean,
    user: LoggedInUser,
  ): Promise<ExamReviewAnswerDto> {
    return this.changeAnswer(answerId, user, (answer) => {
      this.checkIsCode(answer);
      if (isFlagged) {
        this.flag(answer);
        return;
      }

      // Taking the flag away is the decision after reading the answer
      answer.isFlagged = false;
      answer.reviewedById = user.id;
      answer.reviewedAt = new Date();
    });
  }

  async findAnswerOrFail(
    answerId: string,
    manager: EntityManager,
  ): Promise<ExamAnswer> {
    const answer = await manager.findOne(ExamAnswer, {
      where: { id: answerId },
      relations: { attempt: true, question: true },
      withDeleted: true,
    });
    if (!answer) {
      throw new NotFoundException('Answer not found');
    }

    return answer;
  }

  checkIsCode(answer: ExamAnswer): void {
    if (answer.question.type !== QuestionType.Code) {
      throw new ConflictException('This is possible only for code answers');
    }
  }

  private async checkIsStaff(
    examId: string,
    user: LoggedInUser,
  ): Promise<void> {
    await this.examService.findStaffExamOrFail(
      examId,
      user,
      this.answerRepository.manager,
    );
  }

  private createAnswerQuery(examId: string) {
    return this.answerRepository
      .createQueryBuilder('answer')
      .withDeleted()
      .innerJoinAndSelect('answer.attempt', 'attempt')
      .innerJoinAndSelect('answer.question', 'question')
      .where('attempt.examId = :examId', { examId })
      .andWhere('attempt.status != :running', {
        running: ExamAttemptStatus.InProgress,
      });
  }

  private flag(answer: ExamAnswer): void {
    answer.isFlagged = true;
    answer.reviewedById = null;
    answer.reviewedAt = null;
  }

  private checkPoints(answer: ExamAnswer, points: number): void {
    if (!HAND_MARKED_TYPES.includes(answer.question.type)) {
      throw new ConflictException('The system marks this answer');
    }
    if (points > answer.question.marks) {
      throw new BadRequestException(
        `The highest marks for this question are ${answer.question.marks}`,
      );
    }
  }

  private changeAnswer(
    answerId: string,
    user: LoggedInUser,
    change: (answer: ExamAnswer) => void,
  ): Promise<ExamReviewAnswerDto> {
    return this.transactionService.run(async ({ manager }) => {
      const { attemptId } = await this.findAnswerOrFail(answerId, manager);
      const attempt = await manager.findOneOrFail(ExamAttempt, {
        where: { id: attemptId },
        lock: { mode: 'pessimistic_write' },
      });
      await this.examService.findStaffExamOrFail(attempt.examId, user, manager);
      if (!MARKABLE_STATUSES.includes(attempt.status)) {
        throw new ConflictException(
          'Answers can be reviewed only between submitting and publishing',
        );
      }

      const answer = await this.findAnswerOrFail(answerId, manager);
      change(answer);
      await manager.save(answer);
      await this.examMarkingService.updateScore(attempt, manager);

      return ExamReviewAnswerDto.fromAnswer(answer);
    });
  }
}
