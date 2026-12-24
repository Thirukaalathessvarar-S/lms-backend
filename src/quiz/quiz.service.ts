import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import type { LoggedInUser } from '../common/decorators/currentUser.decorator.js';
import {
  type Transaction,
  TransactionService,
} from '../common/transaction/transaction.service.js';
import { pickDefined } from '../common/utils/pickDefined.js';
import { CompletionService } from '../completion/completion.service.js';
import { CourseService } from '../course/course.service.js';
import { CourseRevisionService } from '../course/courseRevision.service.js';
import { Course } from '../course/entity/course.entity.js';
import { Lesson } from '../lesson/entity/lesson.entity.js';
import { LessonRevision } from '../lesson/entity/lessonRevision.entity.js';
import { LessonAccessService } from '../lesson/lessonAccess.service.js';
import type { QuestionContent } from '../question/questionContent.js';
import { QuestionSetService } from '../question/questionSet.service.js';
import { CreateQuizDto } from './dto/createQuiz.dto.js';
import { QuizResponseDto } from './dto/quizResponse.dto.js';
import { UpdateQuizDto } from './dto/updateQuiz.dto.js';
import { Quiz, QuizType } from './entity/quiz.entity.js';
import {
  type QuizContent,
  QuizRevision,
} from './entity/quizRevision.entity.js';
import { QUIZ_TABLES } from './quizTables.js';

const MAX_QUIZZES_PER_LESSON = 100;

@Injectable()
export class QuizService {
  constructor(
    @InjectRepository(Quiz)
    private readonly quizRepository: Repository<Quiz>,
    private readonly transactionService: TransactionService,
    private readonly courseService: CourseService,
    private readonly courseRevisionService: CourseRevisionService,
    private readonly lessonAccessService: LessonAccessService,
    private readonly questionSetService: QuestionSetService,
    private readonly completionService: CompletionService,
  ) {}

  async findLessonQuizzes(
    lessonId: string,
    user: LoggedInUser,
  ): Promise<QuizResponseDto[]> {
    await this.lessonAccessService.findOpenLessonOrFail(lessonId, user);
    const quizzes = await this.quizRepository.find({
      where: { lessonId },
      order: { createdAt: 'ASC', id: 'ASC' },
      take: MAX_QUIZZES_PER_LESSON,
    });

    return quizzes.map((quiz) => QuizResponseDto.fromEntity(quiz));
  }

  async findQuiz(quizId: string, user: LoggedInUser): Promise<QuizResponseDto> {
    const quiz = await this.findQuizOrFail(quizId);
    const { isStaff } = await this.lessonAccessService.findOpenLessonOrFail(
      quiz.lessonId,
      user,
    );
    if (!isStaff) {
      return QuizResponseDto.fromEntity(quiz);
    }

    const content = await this.findContent(quiz);

    return QuizResponseDto.fromContent(quiz.id, content, null);
  }

  async createQuiz(
    lessonId: string,
    createQuizDto: CreateQuizDto,
    user: LoggedInUser,
  ): Promise<QuizResponseDto> {
    const manager = this.quizRepository.manager;
    const lesson = await manager.findOneBy(Lesson, { id: lessonId });
    const course = await this.courseService.findEditableCourseOfItemOrFail(
      LessonRevision,
      { id: lessonId, liveCourseId: lesson?.courseId },
      user,
    );
    const content: QuizContent = {
      lessonId,
      title: createQuizDto.title,
      type: createQuizDto.type,
      timeLimitSeconds: createQuizDto.timeLimitSeconds ?? null,
      passPercent: createQuizDto.passPercent,
      isRequired: createQuizDto.isRequired,
      questions: createQuizDto.questions,
    };
    this.checkTimeLimit(content);
    await this.questionSetService.checkFiles(course.id, content.questions, []);

    // A quiz of a lesson that is not live yet has to wait with that lesson
    if (!lesson || this.courseRevisionService.needsRevision(course, user)) {
      return this.saveInRevision(course.id, null, { live: null, content });
    }

    const quizId = await this.transactionService.run(async (transaction) => {
      const quiz = await transaction.manager.save(Quiz, listFields(content));
      await this.saveQuestions(quiz.id, content.questions, transaction);

      return quiz.id;
    });

    return this.findQuiz(quizId, user);
  }

  async updateQuiz(
    quizId: string,
    updateQuizDto: UpdateQuizDto,
    user: LoggedInUser,
  ): Promise<QuizResponseDto> {
    const quiz = await this.quizRepository.findOne({
      where: { id: quizId },
      relations: { lesson: true },
    });
    const course = await this.findEditableCourseOrFail(quizId, quiz, user);
    const live = quiz ? await this.findContent(quiz) : null;
    const changes = this.listChanges(updateQuizDto);
    if (changes.questions) {
      await this.questionSetService.checkFiles(
        course.id,
        changes.questions,
        live?.questions ?? [],
      );
    }

    if (!quiz || this.courseRevisionService.needsRevision(course, user)) {
      return this.saveInRevision(course.id, quizId, {
        live,
        content: changes,
      });
    }

    this.checkTimeLimit({ ...listFields(quiz), ...changes });
    await this.transactionService.run(async (transaction) => {
      Object.assign(quiz, listFields(changes));
      await transaction.manager.save(quiz);
      if (changes.questions) {
        await this.saveQuestions(quiz.id, changes.questions, transaction);
      }
      // A quiz that is no longer required may have been the last thing to do
      await this.completionService.updateAllStudents(course.id, transaction);
    });

    return this.findQuiz(quizId, user);
  }

  async removeQuiz(quizId: string, user: LoggedInUser): Promise<void> {
    const quiz = await this.quizRepository.findOne({
      where: { id: quizId },
      relations: { lesson: true },
    });
    const course = await this.findEditableCourseOrFail(quizId, quiz, user);

    await this.transactionService.run(async (transaction) => {
      if (!quiz || this.courseRevisionService.needsRevision(course, user)) {
        await this.courseRevisionService.removeItem(
          QuizRevision,
          { courseId: course.id, itemId: quizId },
          transaction,
        );
        return;
      }

      await this.removeWithQuestions(quiz.id, transaction);
      await this.completionService.updateAllStudents(course.id, transaction);
    });
  }

  async removeWithQuestions(
    quizId: string,
    transaction: Transaction,
  ): Promise<void> {
    await this.saveQuestions(quizId, [], transaction);
    await transaction.manager.softDelete(Quiz, quizId);
  }

  saveQuestions(
    quizId: string,
    questions: QuestionContent[],
    transaction: Transaction,
  ): Promise<void> {
    return this.questionSetService.saveQuestions(
      QUIZ_TABLES,
      quizId,
      questions,
      transaction,
    );
  }

  private async findQuizOrFail(quizId: string): Promise<Quiz> {
    const quiz = await this.quizRepository.findOneBy({ id: quizId });
    if (!quiz) {
      throw new NotFoundException('Quiz not found');
    }

    return quiz;
  }

  private async findContent(quiz: Quiz): Promise<QuizContent> {
    const questions = await this.questionSetService.findQuestions(
      QUIZ_TABLES,
      quiz.id,
      this.quizRepository.manager,
    );

    return {
      lessonId: quiz.lessonId,
      title: quiz.title,
      type: quiz.type,
      timeLimitSeconds: quiz.timeLimitSeconds,
      passPercent: quiz.passPercent,
      isRequired: quiz.isRequired,
      questions: questions.map((question) =>
        this.questionSetService.createContent(question),
      ),
    };
  }

  private findEditableCourseOrFail(
    quizId: string,
    quiz: Quiz | null,
    user: LoggedInUser,
  ): Promise<Course> {
    return this.courseService.findEditableCourseOfItemOrFail(
      QuizRevision,
      { id: quizId, liveCourseId: quiz?.lesson?.courseId },
      user,
    );
  }

  private listChanges(updateQuizDto: UpdateQuizDto): Partial<QuizContent> {
    const isNormal = updateQuizDto.type === QuizType.Normal;

    return pickDefined({
      title: updateQuizDto.title,
      type: updateQuizDto.type,
      timeLimitSeconds: isNormal ? null : updateQuizDto.timeLimitSeconds,
      passPercent: updateQuizDto.passPercent,
      isRequired: updateQuizDto.isRequired,
      questions: updateQuizDto.questions,
    });
  }

  private checkTimeLimit(
    content: Partial<Pick<Quiz, 'type' | 'timeLimitSeconds'>>,
  ): void {
    const isPractice = content.type === QuizType.Practice;
    const hasTimeLimit = Boolean(content.timeLimitSeconds);
    if (isPractice && !hasTimeLimit) {
      throw new BadRequestException('A practice quiz needs timeLimitSeconds');
    }
    if (!isPractice && hasTimeLimit) {
      throw new BadRequestException('Only a practice quiz has a time limit');
    }
  }

  private async saveInRevision(
    courseId: string,
    quizId: string | null,
    quiz: { live: QuizContent | null; content: Partial<QuizContent> },
  ): Promise<QuizResponseDto> {
    const item = await this.transactionService.run(async (transaction) => {
      const savedItem = await this.courseRevisionService.saveItem(
        QuizRevision,
        { courseId, itemId: quizId, changes: quiz.content },
        transaction,
      );
      this.checkTimeLimit({ ...quiz.live, ...savedItem.content });

      return savedItem;
    });
    // A new item has every field, and an existing one has them in `live`
    const content = { ...quiz.live, ...item.content } as QuizContent;

    return QuizResponseDto.fromContent(
      item.targetId ?? item.id,
      content,
      item.revisionId,
    );
  }
}

// The columns of the quiz itself, without its questions
function listFields(content: Partial<QuizContent>): Partial<Quiz> {
  return pickDefined({
    lessonId: content.lessonId,
    title: content.title,
    type: content.type,
    timeLimitSeconds: content.timeLimitSeconds,
    passPercent: content.passPercent,
    isRequired: content.isRequired,
  });
}
