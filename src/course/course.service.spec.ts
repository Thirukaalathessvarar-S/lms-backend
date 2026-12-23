import {
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { QueryFailedError, type Repository } from 'typeorm';
import { Role } from '../common/constants/role.js';
import { CourseService } from './course.service.js';
import { Course, CourseLevel, CourseStatus } from './entity/course.entity.js';

const teacher = { id: 'teacher-1', role: Role.Teacher };
const otherTeacher = { id: 'teacher-2', role: Role.Teacher };
const admin = { id: 'admin-1', role: Role.Admin };
const student = { id: 'student-1', role: Role.Student };

function createServiceWith(course: Partial<Course>) {
  const courseRepository = {
    create: vi.fn((values) => values),
    findOneBy: vi.fn().mockResolvedValue({ teacherId: teacher.id, ...course }),
    save: vi.fn(async (savedCourse) => savedCourse),
  };
  const courseService = new CourseService(
    courseRepository as unknown as Repository<Course>,
  );

  return { courseService, courseRepository };
}

describe('CourseService', () => {
  it('moves a draft course to pending when its teacher submits it', async () => {
    const { courseService } = createServiceWith({ status: CourseStatus.Draft });

    const course = await courseService.submitForReview('course-1', teacher);

    expect(course.status).toBe(CourseStatus.Pending);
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

  it('sends a live course back to pending when its teacher edits it', async () => {
    const { courseService } = createServiceWith({
      status: CourseStatus.Approved,
    });

    const course = await courseService.updateCourse(
      'course-1',
      { price: 100 },
      teacher,
    );

    expect(course.status).toBe(CourseStatus.Pending);
    expect(course.price).toBe(100);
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
    const { courseService, courseRepository } = createServiceWith({
      status: CourseStatus.Pending,
    });

    await courseService.requestChanges('course-1', 'Fix the title', admin.id);

    expect(courseRepository.save).toHaveBeenCalledWith(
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
});
