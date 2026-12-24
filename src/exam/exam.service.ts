import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { type EntityManager, IsNull, Not, Repository } from 'typeorm';
import type { LoggedInUser } from '../common/decorators/currentUser.decorator.js';
import { TransactionService } from '../common/transaction/transaction.service.js';
import { isCourseStaff } from '../common/utils/isCourseStaff.js';
import { pickDefined } from '../common/utils/pickDefined.js';
import { CourseService } from '../course/course.service.js';
import { CourseRevisionService } from '../course/courseRevision.service.js';
import { Course } from '../course/entity/course.entity.js';
import { EnrollmentService } from '../enrollment/enrollment.service.js';
import { QuestionSetService } from '../question/questionSet.service.js';
import { CreateExamDto } from './dto/createExam.dto.js';
import { ExamResponseDto } from './dto/examResponse.dto.js';
import { UpdateExamDto } from './dto/updateExam.dto.js';
import { Exam } from './entity/exam.entity.js';
import {
  type ExamContent,
  ExamRevision,
} from './entity/examRevision.entity.js';
import { ExamAccessService } from './examAccess.service.js';
import { ExamChangeService, listExamFields } from './examChange.service.js';
import { EXAM_TABLES } from './examTables.js';
import { checkExam } from './utils/checkExam.js';

const MAX_EXAMS_PER_COURSE = 100;

@Injectable()
export class ExamService {
  constructor(
    @InjectRepository(Exam)
    private readonly examRepository: Repository<Exam>,
    private readonly transactionService: TransactionService,
    private readonly courseService: CourseService,
    private readonly courseRevisionService: CourseRevisionService,
    private readonly enrollmentService: EnrollmentService,
    private readonly questionSetService: QuestionSetService,
    private readonly examAccessService: ExamAccessService,
    private readonly examChangeService: ExamChangeService,
  ) {}

  async findCourseExams(
    courseId: string,
    user: LoggedInUser,
  ): Promise<ExamResponseDto[]> {
    const course = await this.courseService.findVisibleCourseOrFail(
      courseId,
      user,
    );
    const isStaff = isCourseStaff(course, user);
    if (!isStaff) {
      await this.checkIsEnrolled(courseId, user.id);
    }

    const exams = await this.examRepository.find({
      where: { courseId, ...(isStaff ? {} : { isPublished: true }) },
      order: { createdAt: 'ASC', id: 'ASC' },
      take: MAX_EXAMS_PER_COURSE,
    });
    if (isStaff) {
      return exams.map((exam) => ExamResponseDto.fromEntity(exam));
    }

    const accessByExam = await this.examAccessService.findAccessByExam(
      exams,
      user.id,
      this.examRepository.manager,
    );

    return exams.map((exam, index) =>
      ExamResponseDto.forStudent(exam, accessByExam[index]),
    );
  }

  async findDeletedExams(
    courseId: string,
    user: LoggedInUser,
  ): Promise<ExamResponseDto[]> {
    await this.courseService.findEditableCourseOrFail(courseId, user);
    const exams = await this.examRepository.find({
      where: { courseId, deletedAt: Not(IsNull()) },
      order: { deletedAt: 'DESC' },
      take: MAX_EXAMS_PER_COURSE,
      withDeleted: true,
    });

    return exams.map((exam) => ExamResponseDto.fromEntity(exam));
  }

  async findExam(examId: string, user: LoggedInUser): Promise<ExamResponseDto> {
    const exam = await this.findExamOrFail(examId);
    if (isCourseStaff(exam.course, user)) {
      const content = await this.findContent(exam);

      return ExamResponseDto.fromContent(exam.id, content, null);
    }

    await this.checkIsOpenToStudent(exam, user.id);
    const access = await this.examAccessService.findAccess(
      exam,
      user.id,
      this.examRepository.manager,
    );

    return ExamResponseDto.forStudent(exam, access);
  }

  async createExam(
    courseId: string,
    createExamDto: CreateExamDto,
    user: LoggedInUser,
  ): Promise<ExamResponseDto> {
    const course = await this.courseService.findEditableCourseOrFail(
      courseId,
      user,
    );
    const { questions } = createExamDto;
    const content = {
      ...listExamFields(createExamDto),
      questions,
    } as ExamContent;
    checkExam(content);
    await this.questionSetService.checkFiles(courseId, questions, []);
    if (this.courseRevisionService.needsRevision(course, user)) {
      return this.saveInRevision(courseId, null, { live: null, content });
    }

    const examId = await this.transactionService.run((transaction) =>
      this.examChangeService.addExam(
        { id: undefined, courseId },
        content,
        transaction,
      ),
    );

    return this.findExam(examId, user);
  }

  async updateExam(
    examId: string,
    updateExamDto: UpdateExamDto,
    user: LoggedInUser,
  ): Promise<ExamResponseDto> {
    const exam = await this.examRepository.findOneBy({ id: examId });
    const course = await this.findEditableCourseOrFail(examId, exam, user);
    const live = exam ? await this.findContent(exam) : null;
    const changes = pickDefined({
      ...listExamFields(updateExamDto),
      questions: updateExamDto.questions,
    });
    if (changes.questions) {
      await this.questionSetService.checkFiles(
        course.id,
        changes.questions,
        live?.questions ?? [],
      );
    }

    const needsRevision = this.courseRevisionService.needsRevision(
      course,
      user,
    );
    if (!exam || !live || needsRevision) {
      return this.saveInRevision(course.id, examId, { live, content: changes });
    }

    checkExam({ ...live, ...changes });
    await this.transactionService.run((transaction) =>
      this.examChangeService.updateExam(exam, changes, transaction),
    );

    return this.findExam(examId, user);
  }

  async removeExam(examId: string, user: LoggedInUser): Promise<void> {
    const exam = await this.examRepository.findOneBy({ id: examId });
    const course = await this.findEditableCourseOrFail(examId, exam, user);

    await this.transactionService.run(async (transaction) => {
      if (!exam || this.courseRevisionService.needsRevision(course, user)) {
        await this.courseRevisionService.removeItem(
          ExamRevision,
          { courseId: course.id, itemId: examId },
          transaction,
        );
        return;
      }

      await this.examChangeService.removeExam(exam, transaction);
    });
  }

  async restoreExam(examId: string, user: LoggedInUser): Promise<void> {
    const exam = await this.examRepository.findOne({
      where: { id: examId },
      withDeleted: true,
    });
    if (!exam?.deletedAt) {
      throw new NotFoundException('Deleted exam not found');
    }
    const course = await this.courseService.findEditableCourseOrFail(
      exam.courseId,
      user,
    );

    await this.transactionService.run(async (transaction) => {
      if (this.courseRevisionService.needsRevision(course, user)) {
        await this.courseRevisionService.restoreItem(
          ExamRevision,
          { courseId: course.id, itemId: examId },
          transaction,
        );
        return;
      }

      await this.examChangeService.restoreExam(exam, transaction);
    });
  }

  async findExamOrFail(examId: string): Promise<Exam> {
    const exam = await this.examRepository.findOne({
      where: { id: examId },
      relations: { course: true },
    });
    if (!exam?.course) {
      throw new NotFoundException('Exam not found');
    }

    return exam;
  }

  // Also finds a deleted exam, because its attempts and results are kept
  async findStaffExamOrFail(
    examId: string,
    user: LoggedInUser,
    manager: EntityManager,
  ): Promise<Exam> {
    const exam = await manager.findOne(Exam, {
      where: { id: examId },
      relations: { course: true },
      withDeleted: true,
    });
    if (!exam) {
      throw new NotFoundException('Exam not found');
    }
    if (!isCourseStaff(exam.course, user)) {
      throw new ForbiddenException('You can manage only your own courses');
    }

    return exam;
  }

  async checkIsOpenToStudent(exam: Exam, studentId: string): Promise<void> {
    if (!exam.isPublished) {
      throw new NotFoundException('Exam not found');
    }
    await this.checkIsEnrolled(exam.courseId, studentId);
  }

  async findContent(exam: Exam): Promise<ExamContent> {
    const questions = await this.questionSetService.findQuestions(
      EXAM_TABLES,
      exam.id,
      this.examRepository.manager,
    );

    return {
      ...listExamFields(exam),
      questions: questions.map((question) =>
        this.questionSetService.createContent(question),
      ),
    } as ExamContent;
  }

  private async checkIsEnrolled(
    courseId: string,
    studentId: string,
  ): Promise<void> {
    const enrollment = await this.enrollmentService.findCurrentEnrollment(
      studentId,
      courseId,
    );
    if (!enrollment) {
      throw new ForbiddenException('Enroll in this course first');
    }
  }

  private findEditableCourseOrFail(
    examId: string,
    exam: Exam | null,
    user: LoggedInUser,
  ): Promise<Course> {
    return this.courseService.findEditableCourseOfItemOrFail(
      ExamRevision,
      { id: examId, liveCourseId: exam?.courseId },
      user,
    );
  }

  private saveInRevision(
    courseId: string,
    examId: string | null,
    exam: { live: ExamContent | null; content: Partial<ExamContent> },
  ): Promise<ExamResponseDto> {
    return this.transactionService.run(async (transaction) => {
      const item = await this.courseRevisionService.saveItem(
        ExamRevision,
        { courseId, itemId: examId, changes: exam.content },
        transaction,
      );
      // A new item has every field, and an existing one has them in `live`
      const content = { ...exam.live, ...item.content } as ExamContent;
      checkExam(content);

      return ExamResponseDto.fromContent(
        item.targetId ?? item.id,
        content,
        item.revisionId,
      );
    });
  }
}
