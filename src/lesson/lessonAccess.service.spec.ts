import { ForbiddenException, NotFoundException } from '@nestjs/common';
import type { Repository } from 'typeorm';
import { Role } from '../common/constants/role.js';
import { CourseStatus } from '../course/entity/course.entity.js';
import type { EnrollmentService } from '../enrollment/enrollment.service.js';
import type { Lesson } from './entity/lesson.entity.js';
import type { LessonProgress } from './entity/lessonProgress.entity.js';
import { LessonAccessService } from './lessonAccess.service.js';

const student = { id: 'student-1', role: Role.Student };
const teacher = { id: 'teacher-1', role: Role.Teacher };

type Situation = {
  isEnrolled?: boolean;
  isPreviousCompleted?: boolean;
  isFreePreview?: boolean;
  courseStatus?: CourseStatus;
};

function createServiceFor(situation: Situation) {
  const lesson = {
    order: 2,
    isFreePreview: situation.isFreePreview ?? false,
    course: {
      teacherId: teacher.id,
      status: situation.courseStatus ?? CourseStatus.Approved,
    },
  };
  const lessonRepository = {
    findOne: vi
      .fn()
      .mockResolvedValueOnce(lesson)
      .mockResolvedValueOnce({ id: 'previous-lesson' }),
  };
  const previousProgress = {
    completedAt: situation.isPreviousCompleted ? new Date() : null,
  };
  const enrollment = situation.isEnrolled ? { id: 'enrollment-1' } : null;

  return new LessonAccessService(
    lessonRepository as unknown as Repository<Lesson>,
    {
      findOneBy: async () => previousProgress,
    } as unknown as Repository<LessonProgress>,
    {
      findCurrentEnrollment: async () => enrollment,
    } as unknown as EnrollmentService,
  );
}

describe('LessonAccessService', () => {
  it('opens a lesson after the previous one is completed', async () => {
    const lessonAccessService = createServiceFor({
      isEnrolled: true,
      isPreviousCompleted: true,
    });

    const access = await lessonAccessService.findOpenLessonOrFail(
      'lesson-2',
      student,
    );

    expect(access.isUnlocked).toBe(true);
  });

  it('keeps a lesson locked until the previous one is completed', async () => {
    const lessonAccessService = createServiceFor({ isEnrolled: true });

    await expect(
      lessonAccessService.findOpenLessonOrFail('lesson-2', student),
    ).rejects.toThrow(ForbiddenException);
  });

  it('refuses a student who is not enrolled', async () => {
    const lessonAccessService = createServiceFor({});

    await expect(
      lessonAccessService.findOpenLessonOrFail('lesson-2', student),
    ).rejects.toThrow(ForbiddenException);
  });

  it('opens a free preview without enrolling', async () => {
    const lessonAccessService = createServiceFor({ isFreePreview: true });

    const access = await lessonAccessService.findOpenLessonOrFail(
      'lesson-2',
      student,
    );

    expect(access.isUnlocked).toBe(false);
  });

  it('hides lessons of a course that is not live from students', async () => {
    const lessonAccessService = createServiceFor({
      isEnrolled: true,
      courseStatus: CourseStatus.Pending,
    });

    await expect(
      lessonAccessService.findOpenLessonOrFail('lesson-2', student),
    ).rejects.toThrow(NotFoundException);
  });

  it('opens every lesson for the course teacher', async () => {
    const lessonAccessService = createServiceFor({
      courseStatus: CourseStatus.Draft,
    });

    const access = await lessonAccessService.findOpenLessonOrFail(
      'lesson-2',
      teacher,
    );

    expect(access.isStaff).toBe(true);
  });
});
