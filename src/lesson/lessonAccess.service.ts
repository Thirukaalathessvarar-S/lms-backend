import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { LessThan, Repository } from 'typeorm';
import type { LoggedInUser } from '../common/decorators/currentUser.decorator.js';
import { isCourseStaff } from '../common/utils/isCourseStaff.js';
import { CourseStatus } from '../course/entity/course.entity.js';
import { EnrollmentService } from '../enrollment/enrollment.service.js';
import { Enrollment } from '../enrollment/entity/enrollment.entity.js';
import { Lesson } from './entity/lesson.entity.js';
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
    if (lesson.course.status !== CourseStatus.Approved) {
      throw new NotFoundException('Lesson not found');
    }

    const enrollment = await this.enrollmentService.findCurrentEnrollment(
      user.id,
      lesson.courseId,
    );
    if (!enrollment && !lesson.isFreePreview) {
      throw new ForbiddenException('Enroll in this course to open the lesson');
    }

    const isUnlocked =
      enrollment !== null && (await this.isPreviousCompleted(lesson, user.id));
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

  private async isPreviousCompleted(
    lesson: Lesson,
    studentId: string,
  ): Promise<boolean> {
    const previousLesson = await this.lessonRepository.findOne({
      where: { courseId: lesson.courseId, order: LessThan(lesson.order) },
      order: { order: 'DESC' },
    });
    if (!previousLesson) {
      return true;
    }

    const previousProgress = await this.progressRepository.findOneBy({
      lessonId: previousLesson.id,
      studentId,
    });

    return Boolean(previousProgress?.completedAt);
  }
}
