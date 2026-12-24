import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { type EntityManager, Repository } from 'typeorm';
import type { LoggedInUser } from '../common/decorators/currentUser.decorator.js';
import { AppEventName } from '../common/event/appEvent.js';
import {
  type Transaction,
  TransactionService,
} from '../common/transaction/transaction.service.js';
import { isCourseStaff } from '../common/utils/isCourseStaff.js';
import { isUniqueViolation } from '../common/utils/isUniqueViolation.js';
import { pickDefined } from '../common/utils/pickDefined.js';
import { CompletionService } from '../completion/completion.service.js';
import { CourseService } from '../course/course.service.js';
import { CourseRevisionService } from '../course/courseRevision.service.js';
import { Course } from '../course/entity/course.entity.js';
import { EnrollmentService } from '../enrollment/enrollment.service.js';
import { CreateLessonDto } from './dto/createLesson.dto.js';
import { LessonOutlineDto, type LessonState } from './dto/lessonOutline.dto.js';
import { LessonResponseDto } from './dto/lessonResponse.dto.js';
import { UpdateLessonDto } from './dto/updateLesson.dto.js';
import { Lesson, LessonType } from './entity/lesson.entity.js';
import {
  type LessonContent,
  LessonRevision,
} from './entity/lessonRevision.entity.js';
import { LessonAccessService } from './lessonAccess.service.js';
import { LessonProgressService } from './lessonProgress.service.js';

@Injectable()
export class LessonService {
  constructor(
    @InjectRepository(Lesson)
    private readonly lessonRepository: Repository<Lesson>,
    private readonly transactionService: TransactionService,
    private readonly courseService: CourseService,
    private readonly courseRevisionService: CourseRevisionService,
    private readonly enrollmentService: EnrollmentService,
    private readonly lessonAccessService: LessonAccessService,
    private readonly lessonProgressService: LessonProgressService,
    private readonly completionService: CompletionService,
  ) {}

  // Not paged: the highest allowed `order` limits how many lessons there can be
  async findCourseLessons(
    courseId: string,
    user: LoggedInUser,
  ): Promise<LessonOutlineDto[]> {
    const course = await this.courseService.findVisibleCourseOrFail(
      courseId,
      user,
    );
    const lessons = await this.lessonRepository.find({
      where: { courseId },
      order: { order: 'ASC' },
    });
    const lessonStates = await this.findLessonStates(course, lessons, user);

    return lessons.map((lesson, index) =>
      LessonOutlineDto.fromEntity(lesson, lessonStates[index]),
    );
  }

  async openLesson(
    lessonId: string,
    user: LoggedInUser,
  ): Promise<LessonResponseDto> {
    const lessonAccess = await this.lessonAccessService.findOpenLessonOrFail(
      lessonId,
      user,
    );
    const lessonProgress =
      await this.lessonProgressService.recordLessonOpened(lessonAccess);

    return LessonResponseDto.fromAccess(lessonAccess, lessonProgress);
  }

  async createLesson(
    courseId: string,
    createLessonDto: CreateLessonDto,
    user: LoggedInUser,
  ): Promise<LessonResponseDto> {
    const course = await this.courseService.findEditableCourseOrFail(
      courseId,
      user,
    );
    const lesson = this.lessonRepository.create({
      courseId,
      type: LessonType.Video,
      isFreePreview: false,
      ...this.listChanges(createLessonDto),
    });
    if (this.courseRevisionService.needsRevision(course, user)) {
      return this.saveInRevision(lesson, null, createLessonDto);
    }

    const savedLesson = await this.saveLesson(lesson, async (transaction) => {
      transaction.addEvent({
        name: AppEventName.LessonAdded,
        recipients: { studentsOfCourseId: courseId },
        details: { courseTitle: course.title, itemTitle: lesson.title },
        link: `/courses/${courseId}`,
      });
      await this.completionService.updateAllStudents(courseId, transaction);
    });

    return LessonResponseDto.fromEntity(savedLesson);
  }

  async updateLesson(
    lessonId: string,
    updateLessonDto: UpdateLessonDto,
    user: LoggedInUser,
  ): Promise<LessonResponseDto> {
    const lesson = await this.findVideoLesson(lessonId);
    const course = await this.findEditableCourseOrFail(lessonId, lesson, user);
    if (!lesson || this.courseRevisionService.needsRevision(course, user)) {
      return this.saveInRevision(
        lesson ?? this.createEmptyLesson(lessonId, course.id),
        lessonId,
        updateLessonDto,
      );
    }

    const hasNewVideo =
      updateLessonDto.videoUrl !== undefined &&
      updateLessonDto.videoUrl !== lesson.videoUrl;
    Object.assign(lesson, pickDefined(this.listChanges(updateLessonDto)));
    const savedLesson = await this.saveLesson(lesson, async ({ manager }) => {
      if (hasNewVideo) {
        await this.lessonProgressService.restartUnfinished(
          [lesson.id],
          manager,
        );
      }
    });

    return LessonResponseDto.fromEntity(savedLesson);
  }

  async removeLesson(lessonId: string, user: LoggedInUser): Promise<void> {
    const lesson = await this.findVideoLesson(lessonId);
    const course = await this.findEditableCourseOrFail(lessonId, lesson, user);

    await this.transactionService.run(async (transaction) => {
      if (!lesson || this.courseRevisionService.needsRevision(course, user)) {
        await this.courseRevisionService.removeItem(
          LessonRevision,
          { courseId: course.id, itemId: lessonId },
          transaction,
        );
        return;
      }

      await transaction.manager.softDelete(Lesson, lesson.id);
      await this.completionService.updateAllStudents(course.id, transaction);
    });
  }

  // Checks that a quiz or an assignment can be linked to this lesson. A lesson
  // that is still in a revision can be linked only inside that revision.
  async isLiveLessonOrFail(
    lessonId: string,
    courseId: string,
    manager: EntityManager,
  ): Promise<boolean> {
    const isLive = await manager.existsBy(Lesson, { id: lessonId, courseId });
    if (isLive) {
      return true;
    }

    const newLesson = await this.courseRevisionService.findOpenItem(
      LessonRevision,
      lessonId,
      manager,
    );
    if (newLesson?.revision.courseId !== courseId) {
      throw new NotFoundException('Lesson not found in this course');
    }

    return false;
  }

  private async findLessonStates(
    course: Course,
    lessons: Lesson[],
    user: LoggedInUser,
  ): Promise<LessonState[]> {
    if (isCourseStaff(course, user)) {
      return lessons.map(() => ({ isLocked: false, isCompleted: false }));
    }

    const enrollment = await this.enrollmentService.findCurrentEnrollment(
      user.id,
      course.id,
    );
    const completedLessonIds =
      await this.lessonProgressService.findCompletedLessonIds(
        user.id,
        course.id,
      );

    return lessons.map((lesson, index) => {
      const isCompleted = completedLessonIds.has(lesson.id);
      const previousVideo = lessons
        .slice(0, index)
        .findLast((previous) => previous.type === LessonType.Video);
      const isNext = !previousVideo || completedLessonIds.has(previousVideo.id);
      const isInTurn = isNext || isCompleted || lesson.type === LessonType.Live;
      const isUnlocked = enrollment !== null && isInTurn;

      return { isLocked: !isUnlocked && !lesson.isFreePreview, isCompleted };
    });
  }

  private async findVideoLesson(lessonId: string): Promise<Lesson | null> {
    const lesson = await this.lessonRepository.findOneBy({ id: lessonId });
    if (lesson?.type === LessonType.Live) {
      throw new ConflictException('Change this lesson as a live class');
    }

    return lesson;
  }

  private findEditableCourseOrFail(
    lessonId: string,
    lesson: Lesson | null,
    user: LoggedInUser,
  ): Promise<Course> {
    return this.courseService.findEditableCourseOfItemOrFail(
      LessonRevision,
      { id: lessonId, liveCourseId: lesson?.courseId },
      user,
    );
  }

  private listChanges(lessonDto: UpdateLessonDto): Partial<LessonContent> {
    return {
      title: lessonDto.title,
      order: lessonDto.order,
      videoUrl: lessonDto.videoUrl,
      durationSeconds: lessonDto.durationSeconds,
      notes: lessonDto.notes,
      isFreePreview: lessonDto.isFreePreview,
    };
  }

  // Stands in for a lesson that exists only in a revision
  private createEmptyLesson(lessonId: string, courseId: string): Lesson {
    return this.lessonRepository.create({
      id: lessonId,
      courseId,
      type: LessonType.Video,
      isFreePreview: false,
    });
  }

  private async saveInRevision(
    lesson: Lesson,
    itemId: string | null,
    lessonDto: UpdateLessonDto,
  ): Promise<LessonResponseDto> {
    const item = await this.transactionService.run((transaction) =>
      this.courseRevisionService.saveItem(
        LessonRevision,
        {
          courseId: lesson.courseId,
          itemId,
          changes: this.listChanges(lessonDto),
        },
        transaction,
      ),
    );
    const response = LessonResponseDto.fromRevision(
      lesson,
      item.content,
      item.revisionId,
    );

    return { ...response, id: item.targetId ?? item.id };
  }

  private async saveLesson(
    lesson: Lesson,
    afterSave: (transaction: Transaction) => Promise<void>,
  ): Promise<Lesson> {
    try {
      return await this.transactionService.run(async (transaction) => {
        const savedLesson = await transaction.manager.save(lesson);
        await afterSave(transaction);

        return savedLesson;
      });
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new ConflictException(
          'Another lesson already has this place in the course',
        );
      }
      throw error;
    }
  }
}
