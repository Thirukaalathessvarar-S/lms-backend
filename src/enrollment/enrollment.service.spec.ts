import { ConflictException, ForbiddenException } from '@nestjs/common';
import type { Repository } from 'typeorm';
import type { BatchService } from '../batch/batch.service.js';
import { Role } from '../common/constants/role.js';
import { createTestTransaction } from '../common/transaction/createTestTransaction.js';
import type { CompletionService } from '../completion/completion.service.js';
import type { CourseService } from '../course/course.service.js';
import { type Course, CourseStatus } from '../course/entity/course.entity.js';
import type { UserService } from '../user/user.service.js';
import { EnrollmentService } from './enrollment.service.js';
import {
  type Enrollment,
  EnrollmentStatus,
  EnrollmentType,
} from './entity/enrollment.entity.js';

const student = { id: 'student-1', role: Role.Student };
const freeCourse = { status: CourseStatus.Approved, price: 0 };
const activeEnrollment = {
  id: 'enrollment-1',
  courseId: 'course-1',
  type: EnrollmentType.Free,
  status: EnrollmentStatus.Active,
  progressPercent: 40,
  expiresAt: null,
} as Enrollment;

function createServiceWith(
  course: Partial<Course>,
  enrollment: Enrollment | null = null,
) {
  const savedEnrollment = enrollment && { ...enrollment };
  const manager = {
    // The course while joining, the enrollment while cancelling
    findOne: vi.fn().mockResolvedValue(savedEnrollment ?? course),
    findOneBy: vi.fn().mockResolvedValue(savedEnrollment),
    findOneByOrFail: vi.fn().mockResolvedValue({
      enrolledAt: new Date(),
      ...savedEnrollment,
    }),
    save: vi.fn().mockResolvedValue({ id: 'enrollment-1' }),
  };
  const batchService = { addNewStudent: vi.fn(), removeFromCourse: vi.fn() };
  const userService = { checkEmailIsVerified: vi.fn() };
  const enrollmentService = new EnrollmentService(
    {
      findOneBy: async () => savedEnrollment,
    } as unknown as Repository<Enrollment>,
    { findVisibleCourseOrFail: async () => course } as unknown as CourseService,
    createTestTransaction(manager).transactionService,
    batchService as unknown as BatchService,
    { updateStudents: vi.fn() } as unknown as CompletionService,
    userService as unknown as UserService,
  );

  return {
    userService,
    enrollmentService,
    manager,
    batchService,
    savedEnrollment,
  };
}

describe('EnrollmentService', () => {
  it('enrolls a student in a free course and puts them in a batch', async () => {
    const { enrollmentService, manager, batchService } =
      createServiceWith(freeCourse);

    await enrollmentService.enroll('course-1', student);

    expect(manager.save).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ type: EnrollmentType.Free }),
    );
    expect(batchService.addNewStudent).toHaveBeenCalledOnce();
  });

  it.each([
    ['a paid course', { ...freeCourse, price: 499 }],
    ['a draft course', { ...freeCourse, status: CourseStatus.Draft }],
    [
      'an unpublished course',
      { ...freeCourse, status: CourseStatus.Unpublished },
    ],
  ])('refuses %s', async (_name, course) => {
    const { enrollmentService } = createServiceWith(course);

    await expect(enrollmentService.enroll('course-1', student)).rejects.toThrow(
      ConflictException,
    );
  });

  it('refuses a student whose email is not verified', async () => {
    const { enrollmentService, userService, manager } =
      createServiceWith(freeCourse);
    userService.checkEmailIsVerified.mockRejectedValue(
      new ForbiddenException(),
    );

    await expect(enrollmentService.enroll('course-1', student)).rejects.toThrow(
      ForbiddenException,
    );
    expect(manager.save).not.toHaveBeenCalled();
  });

  it('refuses a student who is already enrolled', async () => {
    const { enrollmentService } = createServiceWith(
      freeCourse,
      activeEnrollment,
    );

    await expect(enrollmentService.enroll('course-1', student)).rejects.toThrow(
      ConflictException,
    );
  });

  it('brings back the old enrollment with its progress', async () => {
    const { enrollmentService, manager } = createServiceWith(freeCourse, {
      ...activeEnrollment,
      status: EnrollmentStatus.Cancelled,
    });

    await enrollmentService.enroll('course-1', student);

    expect(manager.save).toHaveBeenCalledWith(
      expect.objectContaining({
        id: 'enrollment-1',
        status: EnrollmentStatus.Active,
        progressPercent: 40,
      }),
    );
  });

  it('takes a student who cancels out of the batch', async () => {
    const { enrollmentService, batchService, savedEnrollment } =
      createServiceWith({}, activeEnrollment);

    await enrollmentService.cancelEnrollment('enrollment-1', student.id);

    expect(savedEnrollment?.status).toBe(EnrollmentStatus.Cancelled);
    expect(batchService.removeFromCourse).toHaveBeenCalledOnce();
  });

  it.each([
    ['a paid enrollment', { type: EnrollmentType.Paid }],
    ['a completed course', { status: EnrollmentStatus.Completed }],
  ])('does not cancel %s', async (_name, difference) => {
    const { enrollmentService } = createServiceWith({}, {
      ...activeEnrollment,
      ...difference,
    } as Enrollment);

    await expect(
      enrollmentService.cancelEnrollment('enrollment-1', student.id),
    ).rejects.toThrow(ConflictException);
  });

  it('gives no access after the enrollment has expired', async () => {
    const { enrollmentService } = createServiceWith(
      {},
      { ...activeEnrollment, expiresAt: new Date('2020-01-01') },
    );

    const enrollment = await enrollmentService.findCurrentEnrollment(
      student.id,
      'course-1',
    );

    expect(enrollment).toBeNull();
  });
});
