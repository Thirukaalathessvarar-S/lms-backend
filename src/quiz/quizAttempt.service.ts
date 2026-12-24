import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { type EntityManager, Repository } from 'typeorm';
import type { LoggedInUser } from '../common/decorators/currentUser.decorator.js';
import { PageQueryDto } from '../common/dto/pageQuery.dto.js';
import { TransactionService } from '../common/transaction/transaction.service.js';
import { isCourseStaff } from '../common/utils/isCourseStaff.js';
import { isUniqueViolation } from '../common/utils/isUniqueViolation.js';
import { PagedResult } from '../common/utils/pagedResult.js';
import { CompletionService } from '../completion/completion.service.js';
import { LessonAccessService } from '../lesson/lessonAccess.service.js';
import { AnswerResultDto } from '../question/dto/answerResult.dto.js';
import { SubmittedAnswerDto } from '../question/dto/submittedAnswer.dto.js';
import { QuestionFileService } from '../question/questionFile.service.js';
import {
  QuestionSetService,
  type QuestionWithOptions,
} from '../question/questionSet.service.js';
import { calculateScore } from '../question/utils/calculateScore.js';
import { checkSubmittedAnswers } from '../question/utils/checkSubmittedAnswers.js';
import { markAnswer } from '../question/utils/markAnswer.js';
import { roundPoints } from '../question/utils/roundPoints.js';
import {
  createShownQuestions,
  createStudentQuestion,
  type StudentQuestion,
} from '../question/utils/shownQuestion.js';
import { QuizAttemptResponseDto } from './dto/quizAttemptResponse.dto.js';
import { QuizAttemptSummaryDto } from './dto/quizAttemptSummary.dto.js';
import { AnswerAttempt } from './entity/answerAttempt.entity.js';
import { Quiz } from './entity/quiz.entity.js';
import { QuizAttempt, QuizAttemptStatus } from './entity/quizAttempt.entity.js';
import type { QuizQuestion } from './entity/quizQuestion.entity.js';
import { QUIZ_TABLES } from './quizTables.js';

@Injectable()
export class QuizAttemptService {
  constructor(
    @InjectRepository(QuizAttempt)
    private readonly attemptRepository: Repository<QuizAttempt>,
    private readonly transactionService: TransactionService,
    private readonly lessonAccessService: LessonAccessService,
    private readonly questionSetService: QuestionSetService,
    private readonly questionFileService: QuestionFileService,
    private readonly completionService: CompletionService,
  ) {}

  // Starting again returns the attempt that is still open
  async startAttempt(
    quizId: string,
    user: LoggedInUser,
  ): Promise<QuizAttemptResponseDto> {
    const quiz = await this.attemptRepository.manager.findOneBy(Quiz, {
      id: quizId,
    });
    if (!quiz) {
      throw new NotFoundException('Quiz not found');
    }
    const { enrollment, isUnlocked } =
      await this.lessonAccessService.findOpenLessonOrFail(quiz.lessonId, user);
    if (!enrollment || !isUnlocked) {
      throw new ForbiddenException(
        'Only students who can open the lesson can take the quiz',
      );
    }

    const openAttempt = await this.findOpenAttempt(quizId, user.id);
    const attempt = openAttempt ?? (await this.createAttempt(quiz, user.id));

    return this.createResponse(attempt);
  }

  async submitAttempt(
    attemptId: string,
    submittedAnswers: SubmittedAnswerDto[],
    studentId: string,
  ): Promise<QuizAttemptResponseDto> {
    const attempt = await this.transactionService.run(async (transaction) => {
      const { manager } = transaction;
      const openAttempt = await this.lockOpenAttemptOrFail(
        attemptId,
        studentId,
        manager,
      );
      await this.markAttempt(openAttempt, submittedAnswers, manager);
      if (openAttempt.isPassed) {
        const quiz = await this.findQuizWithLesson(openAttempt.quizId, manager);
        await this.completionService.updateStudents(
          quiz.lesson.courseId,
          [studentId],
          transaction,
        );
      }

      return openAttempt;
    });

    return this.createResponse(attempt);
  }

  async findAttempt(
    attemptId: string,
    user: LoggedInUser,
  ): Promise<QuizAttemptResponseDto> {
    const attempt = await this.attemptRepository.findOneBy({ id: attemptId });
    if (!attempt) {
      throw new NotFoundException('Attempt not found');
    }
    if (attempt.studentId !== user.id) {
      await this.checkIsStaff(attempt.quizId, user);
    }

    return this.createResponse(attempt);
  }

  findMyAttempts(
    quizId: string,
    pageQuery: PageQueryDto,
    studentId: string,
  ): Promise<PagedResult<QuizAttemptSummaryDto>> {
    return this.findAttemptPage({ quizId, studentId }, pageQuery);
  }

  async findQuizAttempts(
    quizId: string,
    pageQuery: PageQueryDto,
    user: LoggedInUser,
  ): Promise<PagedResult<QuizAttemptSummaryDto>> {
    await this.checkIsStaff(quizId, user);

    return this.findAttemptPage({ quizId }, pageQuery);
  }

  // Also finds deleted quizzes, because their attempts are kept
  async checkIsStaff(quizId: string, user: LoggedInUser): Promise<void> {
    const quiz = await this.findQuizWithLesson(
      quizId,
      this.attemptRepository.manager,
    );
    if (!isCourseStaff(quiz.lesson.course, user)) {
      throw new ForbiddenException('You can see only your own attempts');
    }
  }

  async findQuizWithLesson(
    quizId: string,
    manager: EntityManager,
  ): Promise<Quiz> {
    const quiz = await manager.findOne(Quiz, {
      where: { id: quizId },
      relations: { lesson: { course: true } },
      withDeleted: true,
    });
    if (!quiz) {
      throw new NotFoundException('Quiz not found');
    }

    return quiz;
  }

  private findOpenAttempt(
    quizId: string,
    studentId: string,
  ): Promise<QuizAttempt | null> {
    return this.attemptRepository.findOneBy({
      quizId,
      studentId,
      status: QuizAttemptStatus.InProgress,
    });
  }

  private async createAttempt(
    quiz: Quiz,
    studentId: string,
  ): Promise<QuizAttempt> {
    const questions = await this.questionSetService.findQuestions(
      QUIZ_TABLES,
      quiz.id,
      this.attemptRepository.manager,
    );
    const attempt = this.attemptRepository.create({
      quizId: quiz.id,
      studentId,
      passPercent: quiz.passPercent,
      shuffledOrder: createShownQuestions(questions),
    });

    try {
      return await this.attemptRepository.save(attempt);
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new ConflictException(
          'This quiz was just started. Open it again',
        );
      }
      throw error;
    }
  }

  // The lock stops two submits sent together from both being marked
  private async lockOpenAttemptOrFail(
    attemptId: string,
    studentId: string,
    manager: EntityManager,
  ): Promise<QuizAttempt> {
    const attempt = await manager.findOne(QuizAttempt, {
      where: { id: attemptId, studentId },
      lock: { mode: 'pessimistic_write' },
    });
    if (!attempt) {
      throw new NotFoundException('Attempt not found');
    }
    if (attempt.status !== QuizAttemptStatus.InProgress) {
      throw new ConflictException('This attempt is already submitted');
    }

    return attempt;
  }

  private async markAttempt(
    attempt: QuizAttempt,
    submittedAnswers: SubmittedAnswerDto[],
    manager: EntityManager,
  ): Promise<void> {
    const questions = await this.findShownQuestions(attempt, manager);
    const answers = checkSubmittedAnswers(submittedAnswers, questions);
    const answerAttempts = questions.map((question) => {
      const answer = answers.get(question.id) ?? null;

      return manager.create(AnswerAttempt, {
        attemptId: attempt.id,
        questionId: question.id,
        answer,
        points: roundPoints(markAnswer(question, answer) ?? 0),
      });
    });
    await manager.save(answerAttempts);

    attempt.status = QuizAttemptStatus.Submitted;
    attempt.submittedAt = new Date();
    attempt.scorePercent = calculateScore(answerAttempts, questions.length);
    attempt.isPassed = attempt.scorePercent >= attempt.passPercent;
    await manager.save(attempt);
  }

  private findShownQuestions(
    attempt: QuizAttempt,
    manager: EntityManager,
  ): Promise<QuestionWithOptions<QuizQuestion>[]> {
    return this.questionSetService.findQuestionsOfAttempt(
      QUIZ_TABLES,
      attempt.shuffledOrder.map((shown) => shown.questionId),
      manager,
    );
  }

  private async createResponse(
    attempt: QuizAttempt,
  ): Promise<QuizAttemptResponseDto> {
    const summary = QuizAttemptSummaryDto.fromEntity(attempt);
    const { manager } = this.attemptRepository;
    const questions = await this.findShownQuestions(attempt, manager);
    if (attempt.status === QuizAttemptStatus.InProgress) {
      const studentQuestions = await this.createStudentQuestions(
        attempt,
        questions,
      );

      return { ...summary, questions: studentQuestions };
    }

    const results = await this.createResults(attempt, questions);

    return { ...summary, results };
  }

  private createStudentQuestions(
    attempt: QuizAttempt,
    questions: QuestionWithOptions<QuizQuestion>[],
  ): Promise<StudentQuestion[]> {
    return Promise.all(
      questions.map(async (question, index) => {
        const links = await this.questionFileService.createLinks(
          question.settings,
        );

        return createStudentQuestion(
          question,
          attempt.shuffledOrder[index],
          links,
        );
      }),
    );
  }

  private async createResults(
    attempt: QuizAttempt,
    questions: QuestionWithOptions<QuizQuestion>[],
  ): Promise<AnswerResultDto[]> {
    const answers = await this.attemptRepository.manager.findBy(AnswerAttempt, {
      attemptId: attempt.id,
    });

    return Promise.all(
      questions.flatMap((question, index) =>
        answers
          .filter((answer) => answer.questionId === question.id)
          .map(async (answer) => {
            const links = await this.questionFileService.createLinks(
              question.settings,
            );

            return AnswerResultDto.fromEntity(answer, question, {
              order: attempt.shuffledOrder[index],
              links,
            });
          }),
      ),
    );
  }

  private async findAttemptPage(
    where: { quizId: string; studentId?: string },
    pageQuery: PageQueryDto,
  ): Promise<PagedResult<QuizAttemptSummaryDto>> {
    const [attempts, total] = await this.attemptRepository.findAndCount({
      where,
      order: { startedAt: 'DESC', id: 'ASC' },
      skip: pageQuery.skip,
      take: pageQuery.limit,
    });
    const summaries = attempts.map((attempt) =>
      QuizAttemptSummaryDto.fromEntity(attempt),
    );

    return new PagedResult(summaries, total, pageQuery.skip);
  }
}
