import {
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { QueryFailedError, type Repository } from 'typeorm';
import { Role } from '../common/constants/role.js';
import { createTestTransaction } from '../common/transaction/createTestTransaction.js';
import type { Enrollment } from '../enrollment/entity/enrollment.entity.js';
import { CourseService } from './course.service.js';
import { CourseRevisionService } from './courseRevision.service.js';
import { Course, CourseLevel, CourseStatus } from './entity/course.entity.js';
import type { CourseRevision } from './entity/courseRevision.entity.js';

const teacher = { id: 'teacher-1', role: Role.Teacher };
const otherTeacher = { id: 'teacher-2', role: Role.Teacher };
const admin = { id: 'admin-1', role: Role.Admin };
const student = { id: 'student-1', role: Role.Student };

type Students = { hasHadStudents?: boolean; isEnrolled?: boolean };

function createServiceWith(course: Partial<Course>, students: Students = {}) {
  const manager = {
    save: vi.fn(async (savedValue) => savedValue),
    findOne: vi.fn(),
    existsBy: vi.fn().mockResolvedValue(students.hasHadStudents ?? false),
    delete: vi.fn(),
    softDelete: vi.fn(),
  };
  const { transactionService, events } = createTestTransaction(manager);
  const courseRepository = {
    create: vi.fn((values) => values),
    findOneBy: vi.fn().mockResolvedValue({ teacherId: teacher.id, ...course }),
    save: vi.fn(async (savedCourse) => savedCourse),
  };
  const courseRevisionService = new CourseRevisionService();
  const saveCourseChanges = vi
    .spyOn(courseRevisionService, 'saveCourseChanges')
    .mockResolvedValue({ id: 'revision-1', price: 100 } as CourseRevision);
  const courseService = new CourseService(
    courseRepository as unknown as Repository<Course>,
    {
      existsBy: async () => students.isEnrolled ?? false,
    } as unknown as Repository<Enrollment>,
    transactionService,
    courseRevisionService,
  );

  return {
    courseService,
    courseRepository,
    manager,
    events,
    saveCourseChanges,
  };
}

describe('CourseService', () => {
  it('moves a draft course to pending when its teacher submits it', async () => {
    const { courseService } = createServiceWith({ status: CourseStatus.Draft });

    const course = await courseService.submitForReview('course-1', teacher);

    expect(course.status).toBe(CourseStatus.Pending);
  });

  it('refuses a title whose address is already a route', async () => {
    const { courseService } = createServiceWith({});

    await expect(
      courseService.createCourse(
        {
          title: 'Categories!',
          description: 'About trading',
          category: 'stocks',
          level: CourseLevel.Beginner,
          price: 0,
        },
        teacher.id,
      ),
    ).rejects.toThrow(ConflictException);
  });

  it('stops a teacher from submitting a course they do not own', async () => {
    const { courseService } = createServiceWith({ status: CourseStatus.Draft });

    await expect(
      courseService.submitForReview('course-1', otherTeacher),
    ).rejects.toThrow(ForbiddenException);
  });

  it('does not submit a course that is already live', async () => {
    const { courseService } = createServiceWith({
      status: CourseStatus.Approved,
    });

    await expect(
      courseService.submitForReview('course-1', teacher),
    ).rejects.toThrow(ConflictException);
  });

  it('keeps a live course live and saves the edit of its teacher apart', async () => {
    const { courseService, courseRepository, saveCourseChanges } =
      createServiceWith({ status: CourseStatus.Approved });

    const course = await courseService.updateCourse(
      'course-1',
      { price: 100 },
      teacher,
    );

    expect(course.status).toBe(CourseStatus.Approved);
    expect(saveCourseChanges).toHaveBeenCalledOnce();
    expect(courseRepository.save).not.toHaveBeenCalled();
  });

  it('keeps a live course live when an admin edits it', async () => {
    const { courseService } = createServiceWith({
      status: CourseStatus.Approved,
    });

    const course = await courseService.updateCourse('course-1', {}, admin);

    expect(course.status).toBe(CourseStatus.Approved);
  });

  it('hides a course that is not live from a student', async () => {
    const { courseService } = createServiceWith({
      status: CourseStatus.Pending,
    });

    await expect(courseService.findCourse('course-1', student)).rejects.toThrow(
      NotFoundException,
    );
  });

  it('approves only a pending course', async () => {
    const { courseService } = createServiceWith({ status: CourseStatus.Draft });

    await expect(
      courseService.approveCourse('course-1', admin.id),
    ).rejects.toThrow(ConflictException);
  });

  it('saves the note and the reviewer when changes are requested', async () => {
    const { courseService, manager } = createServiceWith({
      status: CourseStatus.Pending,
    });

    await courseService.requestChanges('course-1', 'Fix the title', admin.id);

    expect(manager.save).toHaveBeenCalledWith(
      expect.objectContaining({
        status: CourseStatus.ChangesRequested,
        reviewNote: 'Fix the title',
        reviewedById: admin.id,
      }),
    );
  });

  it('answers with a conflict when the title is already used', async () => {
    const { courseService, courseRepository } = createServiceWith({});
    const databaseError = Object.assign(new Error(), { code: '23505' });
    courseRepository.save.mockRejectedValue(
      new QueryFailedError('INSERT', [], databaseError),
    );
    const createCourseDto = {
      title: 'Forex',
      description: 'Basics',
      category: 'trading',
      level: CourseLevel.Beginner,
      price: 0,
    };

    await expect(
      courseService.createCourse(createCourseDto, teacher.id),
    ).rejects.toThrow(ConflictException);
  });

  it('shows an unpublished course to a student who joined before', async () => {
    const { courseService } = createServiceWith(
      { status: CourseStatus.Unpublished },
      { isEnrolled: true },
    );

    const course = await courseService.findCourse('course-1', student);

    expect(course.status).toBe(CourseStatus.Unpublished);
  });

  it('hides an unpublished course from everyone else', async () => {
    const { courseService } = createServiceWith({
      status: CourseStatus.Unpublished,
    });

    await expect(courseService.findCourse('course-1', student)).rejects.toThrow(
      NotFoundException,
    );
  });

  it('publishes an unpublished course again without a review', async () => {
    const { courseService } = createServiceWith({
      status: CourseStatus.Unpublished,
    });

    const course = await courseService.publishCourse('course-1', teacher);

    expect(course.status).toBe(CourseStatus.Approved);
  });

  it('tells the teacher only when an admin unpublishes the course', async () => {
    const byTeacher = createServiceWith({ status: CourseStatus.Approved });
    const byAdmin = createServiceWith({ status: CourseStatus.Approved });

    await byTeacher.courseService.unpublishCourse('course-1', teacher);
    await byAdmin.courseService.unpublishCourse('course-1', admin);

    expect(byTeacher.events).toHaveLength(0);
    expect(byAdmin.events).toHaveLength(1);
  });

  it('does not delete a course that has had students', async () => {
    const { courseService, manager } = createServiceWith(
      { status: CourseStatus.Approved },
      { hasHadStudents: true },
    );

    await expect(
      courseService.removeCourse('course-1', teacher),
    ).rejects.toThrow(ConflictException);
    expect(manager.softDelete).not.toHaveBeenCalled();
  });
});
