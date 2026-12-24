import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { type FindOptionsWhere, Repository } from 'typeorm';
import type { LoggedInUser } from '../common/decorators/currentUser.decorator.js';
import { PageQueryDto } from '../common/dto/pageQuery.dto.js';
import { PagedResult } from '../common/utils/pagedResult.js';
import { AnswerResultDto } from '../question/dto/answerResult.dto.js';
import { QuestionFileService } from '../question/questionFile.service.js';
import type { QuestionWithOptions } from '../question/questionSet.service.js';
import { createStudentQuestion } from '../question/utils/shownQuestion.js';
import { DownloadResponseDto } from '../storage/dto/downloadResponse.dto.js';
import { StorageService } from '../storage/storage.service.js';
import { ExamAttemptResponseDto } from './dto/examAttemptResponse.dto.js';
import { ExamAttemptSummaryDto } from './dto/examAttemptSummary.dto.js';
import { ExamReviewAnswerDto } from './dto/examReviewAnswer.dto.js';
import { ExamAnswer } from './entity/examAnswer.entity.js';
import { ExamAttempt, ExamAttemptStatus } from './entity/examAttempt.entity.js';
import type { ExamQuestion } from './entity/examQuestion.entity.js';
import { ExamService } from './exam.service.js';
import { ExamAttemptService } from './examAttempt.service.js';
import { ExamMarkingService } from './examMarking.service.js';

// Shows attempts and results, to the student and to the staff
@Injectable()
export class ExamResultService {
  constructor(
    @InjectRepository(ExamAttempt)
    private readonly attemptRepository: Repository<ExamAttempt>,
    @InjectRepository(ExamAnswer)
    private readonly answerRepository: Repository<ExamAnswer>,
    private readonly examService: ExamService,
    private readonly examAttemptService: ExamAttemptService,
    private readonly examMarkingService: ExamMarkingService,
    private readonly questionFileService: QuestionFileService,
    private readonly storageService: StorageService,
  ) {}

  async findAttempt(
    attemptId: string,
    user: LoggedInUser,
  ): Promise<ExamAttemptResponseDto> {
    await this.examAttemptService.closeOverdueAttempts({ id: attemptId });
    const attempt = await this.findAttemptOrFail(attemptId);
    if (attempt.studentId !== user.id) {
      return this.createStaffResponse(attempt, user);
    }

    const summary = ExamAttemptSummaryDto.forStudent(attempt);
    if (attempt.status === ExamAttemptStatus.InProgress) {
      const openQuestions = await this.findOpenQuestions(attempt);

      return { ...summary, ...openQuestions };
    }
    if (attempt.status === ExamAttemptStatus.Published) {
      const results = await this.findResults(attempt);

      return { ...summary, ...results };
    }

    return summary;
  }

  findMyAttempts(
    examId: string,
    pageQuery: PageQueryDto,
    studentId: string,
  ): Promise<PagedResult<ExamAttemptSummaryDto>> {
    return this.findAttemptPage({ examId, studentId }, pageQuery, (attempt) =>
      ExamAttemptSummaryDto.forStudent(attempt),
    );
  }

  async findExamAttempts(
    examId: string,
    pageQuery: PageQueryDto,
    user: LoggedInUser,
  ): Promise<PagedResult<ExamAttemptSummaryDto>> {
    await this.examService.findStaffExamOrFail(
      examId,
      user,
      this.attemptRepository.manager,
    );

    return this.findAttemptPage({ examId }, pageQuery, (attempt) =>
      ExamAttemptSummaryDto.fromEntity(attempt),
    );
  }

  async createFileDownload(
    answerId: string,
    fileKey: string,
    user: LoggedInUser,
  ): Promise<DownloadResponseDto> {
    const answer = await this.answerRepository.findOne({
      where: { id: answerId },
      relations: { attempt: true },
    });
    if (!answer) {
      throw new NotFoundException('Answer not found');
    }
    if (answer.attempt.studentId !== user.id) {
      await this.examService.findStaffExamOrFail(
        answer.attempt.examId,
        user,
        this.answerRepository.manager,
      );
    }

    const files =
      answer.answer && 'files' in answer.answer ? answer.answer.files : [];
    const file = files.find(({ key }) => key === fileKey);
    if (!file) {
      throw new NotFoundException('File not found');
    }
    const downloadUrl = await this.storageService.createDownloadUrl(file);

    return { downloadUrl };
  }

  private async findAttemptOrFail(attemptId: string): Promise<ExamAttempt> {
    const attempt = await this.attemptRepository.findOneBy({ id: attemptId });
    if (!attempt) {
      throw new NotFoundException('Attempt not found');
    }

    return attempt;
  }

  private async createStaffResponse(
    attempt: ExamAttempt,
    user: LoggedInUser,
  ): Promise<ExamAttemptResponseDto> {
    await this.examService.findStaffExamOrFail(
      attempt.examId,
      user,
      this.attemptRepository.manager,
    );
    const answers = await this.answerRepository.find({
      where: { attemptId: attempt.id },
      relations: { attempt: true, question: true },
      withDeleted: true,
    });

    return {
      ...ExamAttemptSummaryDto.fromEntity(attempt),
      answers: answers.map((answer) => ExamReviewAnswerDto.fromAnswer(answer)),
    };
  }

  private async findOpenQuestions(
    attempt: ExamAttempt,
  ): Promise<Pick<ExamAttemptResponseDto, 'questions'>> {
    const { questions, answers } = await this.findAnswered(attempt);
    const openQuestions = questions.map(async (question, index) => {
      const links = await this.questionFileService.createLinks(
        question.settings,
      );
      const savedAnswer = answers.find(
        ({ questionId }) => questionId === question.id,
      );

      return {
        ...createStudentQuestion(question, attempt.pickedOrder[index], links),
        answer: savedAnswer?.answer ?? null,
      };
    });

    return { questions: await Promise.all(openQuestions) };
  }

  private async findResults(
    attempt: ExamAttempt,
  ): Promise<Pick<ExamAttemptResponseDto, 'results'>> {
    const { questions, answers } = await this.findAnswered(attempt);
    const results = questions.flatMap((question, index) =>
      answers
        .filter((answer) => answer.questionId === question.id)
        .map(async (answer) => {
          const links = await this.questionFileService.createLinks(
            question.settings,
          );
          const result = AnswerResultDto.fromEntity(answer, question, {
            order: attempt.pickedOrder[index],
            links,
          });

          return {
            ...result,
            maxMarks: question.marks,
            feedback: answer.feedback,
          };
        }),
    );

    return { results: await Promise.all(results) };
  }

  private async findAnswered(attempt: ExamAttempt): Promise<{
    questions: QuestionWithOptions<ExamQuestion>[];
    answers: ExamAnswer[];
  }> {
    const questions = await this.examMarkingService.findShownQuestions(
      attempt,
      this.attemptRepository.manager,
    );
    const answers = await this.answerRepository.findBy({
      attemptId: attempt.id,
    });

    return { questions, answers };
  }

  private async findAttemptPage(
    where: FindOptionsWhere<ExamAttempt>,
    pageQuery: PageQueryDto,
    createSummary: (attempt: ExamAttempt) => ExamAttemptSummaryDto,
  ): Promise<PagedResult<ExamAttemptSummaryDto>> {
    const [attempts, total] = await this.attemptRepository.findAndCount({
      where,
      order: { startedAt: 'DESC', id: 'ASC' },
      skip: pageQuery.skip,
      take: pageQuery.limit,
    });
    const summaries = attempts.map((attempt) => createSummary(attempt));

    return new PagedResult(summaries, total, pageQuery.skip);
  }
}
