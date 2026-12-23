import { ConflictException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, EntityManager, Repository } from 'typeorm';
import type { LoggedInUser } from '../common/decorators/currentUser.decorator.js';
import { isCourseStaff } from '../common/utils/isCourseStaff.js';
import { isUniqueViolation } from '../common/utils/isUniqueViolation.js';
import { CourseService } from '../course/course.service.js';
import { Course } from '../course/entity/course.entity.js';
import { EnrollmentService } from '../enrollment/enrollment.service.js';
import { CreateLessonDto } from './dto/createLesson.dto.js';
import { LessonOutlineDto, type LessonState } from './dto/lessonOutline.dto.js';
import { LessonResponseDto } from './dto/lessonResponse.dto.js';
import { UpdateLessonDto } from './dto/updateLesson.dto.js';
import { Lesson } from './entity/lesson.entity.js';
import { LessonAccessService } from './lessonAccess.service.js';
import { LessonProgressService } from './lessonProgress.service.js';

@Injectable()
export class LessonService {
  constructor(
    @InjectRepository(Lesson)
    private readonly lessonRepository: Repository<Lesson>,
    private readonly dataSource: DataSource,
    private readonly courseService: CourseService,
    private readonly enrollmentService: EnrollmentService,
    private readonly lessonAccessService: LessonAccessService,
    private readonly lessonProgressService: LessonProgressService,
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

    return LessonResponseDto.fromEntity(lessonAccess.lesson, lessonProgress);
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
      title: createLessonDto.title,
      order: createLessonDto.order,
      videoUrl: createLessonDto.videoUrl,
      durationSeconds: createLessonDto.durationSeconds,
      notes: createLessonDto.notes,
      isFreePreview: createLessonDto.isFreePreview,
    });
    const savedLesson = await this.saveLesson(lesson, course, user);

    return LessonResponseDto.fromEntity(savedLesson, null);
  }

  async updateLesson(
    lessonId: string,
    updateLessonDto: UpdateLessonDto,
    user: LoggedInUser,
  ): Promise<LessonResponseDto> {
    const lesson = await this.lessonAccessService.findLessonOrFail(lessonId);
    const course = await this.courseService.findEditableCourseOrFail(
      lesson.courseId,
      user,
    );

    lesson.title = updateLessonDto.title ?? lesson.title;
    lesson.order = updateLessonDto.order ?? lesson.order;
    lesson.videoUrl = updateLessonDto.videoUrl ?? lesson.videoUrl;
    lesson.durationSeconds =
      updateLessonDto.durationSeconds ?? lesson.durationSeconds;
    lesson.notes = updateLessonDto.notes ?? lesson.notes;
    lesson.isFreePreview =
      updateLessonDto.isFreePreview ?? lesson.isFreePreview;
    const savedLesson = await this.saveLesson(lesson, course, user);

    return LessonResponseDto.fromEntity(savedLesson, null);
  }

  async removeLesson(lessonId: string, user: LoggedInUser): Promise<void> {
    const lesson = await this.lessonAccessService.findLessonOrFail(lessonId);
    const course = await this.courseService.findEditableCourseOrFail(
      lesson.courseId,
      user,
    );

    await this.dataSource.transaction(async (manager) => {
      await manager.softDelete(Lesson, lesson.id);
      await this.courseService.recordLessonEdit(course, user, manager);
    });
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
      const isFirst = index === 0;
      const isPreviousCompleted =
        isFirst || completedLessonIds.has(lessons[index - 1].id);
      const isUnlocked = enrollment !== null && isPreviousCompleted;

      return {
        isLocked: !isUnlocked && !lesson.isFreePreview,
        isCompleted: completedLessonIds.has(lesson.id),
      };
    });
  }

  private async saveLesson(
    lesson: Lesson,
    course: Course,
    user: LoggedInUser,
  ): Promise<Lesson> {
    try {
      return await this.dataSource.transaction(
        async (manager: EntityManager) => {
          await this.courseService.recordLessonEdit(course, user, manager);

          return manager.save(lesson);
        },
      );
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
