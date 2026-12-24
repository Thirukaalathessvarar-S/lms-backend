import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, LessThan, Not, Repository } from 'typeorm';
import type { LoggedInUser } from '../common/decorators/currentUser.decorator.js';
import { isCourseStaff } from '../common/utils/isCourseStaff.js';
import { CourseStatus } from '../course/entity/course.entity.js';
import { EnrollmentService } from '../enrollment/enrollment.service.js';
import { Enrollment } from '../enrollment/entity/enrollment.entity.js';
import { Lesson, LessonType } from './entity/lesson.entity.js';
import { LessonProgress } from './entity/lessonProgress.entity.js';

export type LessonAccess = {
  lesson: Lesson;
  isStaff: boolean;
  enrollment: Enrollment | null;
  // False for a free preview that is opened before its turn
  isUnlocked: boolean;
};

@Injectable()
export class LessonAccessService {
  constructor(
    @InjectRepository(Lesson)
    private readonly lessonRepository: Repository<Lesson>,
    @InjectRepository(LessonProgress)
    private readonly progressRepository: Repository<LessonProgress>,
    private readonly enrollmentService: EnrollmentService,
  ) {}

  async findOpenLessonOrFail(
    lessonId: string,
    user: LoggedInUser,
  ): Promise<LessonAccess> {
    const lesson = await this.findLessonOrFail(lessonId);
    if (isCourseStaff(lesson.course, user)) {
      return { lesson, isStaff: true, enrollment: null, isUnlocked: true };
    }

    const enrollment = await this.enrollmentService.findCurrentEnrollment(
      user.id,
      lesson.courseId,
    );
    this.checkIsVisible(lesson, enrollment);
    if (!enrollment && !lesson.isFreePreview) {
      throw new ForbiddenException('Enroll in this course to open the lesson');
    }

    const isUnlocked =
      enrollment !== null && (await this.isUnlockedFor(lesson, user.id));
    if (!isUnlocked && !lesson.isFreePreview) {
      throw new ForbiddenException('Complete the previous lesson first');
    }

    return { lesson, isStaff: false, enrollment, isUnlocked };
  }

  async findLessonOrFail(lessonId: string): Promise<Lesson> {
    const lesson = await this.lessonRepository.findOne({
      where: { id: lessonId },
      relations: { course: true },
    });
    if (!lesson) {
      throw new NotFoundException('Lesson not found');
    }

    return lesson;
  }

  // Students of an unpublished course keep their access. Nobody else sees it.
  private checkIsVisible(lesson: Lesson, enrollment: Enrollment | null): void {
    const { status } = lesson.course;
    const isOpenToStudents =
      status === CourseStatus.Unpublished && enrollment !== null;
    if (status !== CourseStatus.Approved && !isOpenToStudents) {
      throw new NotFoundException('Lesson not found');
    }
  }

  private async isUnlockedFor(
    lesson: Lesson,
    studentId: string,
  ): Promise<boolean> {
    if (lesson.type === LessonType.Live) {
      return true;
    }

    const isPreviousCompleted = await this.isPreviousCompleted(
      lesson,
      studentId,
    );
    if (isPreviousCompleted) {
      return true;
    }

    // A completed lesson stays open when a new one is added before it
    return this.isCompleted(lesson.id, studentId);
  }

  private async isPreviousCompleted(
    lesson: Lesson,
    studentId: string,
  ): Promise<boolean> {
    // Live classes are skipped: a future class must not stop the student
    const previousLesson = await this.lessonRepository.findOne({
      where: {
        courseId: lesson.courseId,
        type: LessonType.Video,
        order: LessThan(lesson.order),
      },
      order: { order: 'DESC' },
    });
    if (!previousLesson) {
      return true;
    }

    return this.isCompleted(previousLesson.id, studentId);
  }

  private isCompleted(lessonId: string, studentId: string): Promise<boolean> {
    return this.progressRepository.existsBy({
      lessonId,
      studentId,
      completedAt: Not(IsNull()),
    });
  }
}
