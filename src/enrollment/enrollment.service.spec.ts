import { ConflictException } from '@nestjs/common';
import type { EntityManager, Repository } from 'typeorm';
import type { CertificateService } from '../certificate/certificate.service.js';
import { Role } from '../common/constants/role.js';
import type { CourseService } from '../course/course.service.js';
import { type Course, CourseStatus } from '../course/entity/course.entity.js';
import { EnrollmentService } from './enrollment.service.js';
import {
  Enrollment,
  EnrollmentStatus,
  EnrollmentType,
} from './entity/enrollment.entity.js';

const student = { id: 'student-1', role: Role.Student };
const activeEnrollment = {
  id: 'enrollment-1',
  status: EnrollmentStatus.Active,
  expiresAt: null,
} as Enrollment;

function createServiceWith(course: Partial<Course>, enrollment?: Enrollment) {
  const enrollmentRepository = {
    create: vi.fn((values) => ({ enrolledAt: new Date(), ...values })),
    save: vi.fn(async (savedEnrollment) => savedEnrollment),
    findOneBy: vi.fn().mockResolvedValue(enrollment ?? null),
  };
  const courseService = {
    findVisibleCourseOrFail: vi.fn().mockResolvedValue(course),
  };
  const certificateService = { issueCertificate: vi.fn() };
  const manager = { update: vi.fn() };
  const enrollmentService = new EnrollmentService(
    enrollmentRepository as unknown as Repository<Enrollment>,
    courseService as unknown as CourseService,
    certificateService as unknown as CertificateService,
  );

  return {
    enrollmentService,
    certificateService,
    manager: manager as unknown as EntityManager,
  };
}

describe('EnrollmentService', () => {
  it('enrolls a student in a free course', async () => {
    const { enrollmentService } = createServiceWith({
      status: CourseStatus.Approved,
      price: 0,
    });

    const enrollment = await enrollmentService.enroll('course-1', student);

    expect(enrollment.type).toBe(EnrollmentType.Free);
  });

  it('refuses a paid course', async () => {
    const { enrollmentService } = createServiceWith({
      status: CourseStatus.Approved,
      price: 499,
    });

    await expect(enrollmentService.enroll('course-1', student)).rejects.toThrow(
      ConflictException,
    );
  });

  it('refuses a course that is not approved, even for its own teacher', async () => {
    const { enrollmentService } = createServiceWith({
      status: CourseStatus.Draft,
      price: 0,
    });

    await expect(enrollmentService.enroll('course-1', student)).rejects.toThrow(
      ConflictException,
    );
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

  it('issues a certificate when every lesson is completed', async () => {
    const { enrollmentService, certificateService, manager } =
      createServiceWith({});

    await enrollmentService.updateProgress(
      activeEnrollment,
      { completedLessons: 3, totalLessons: 3 },
      manager,
    );

    expect(certificateService.issueCertificate).toHaveBeenCalledWith(
      'enrollment-1',
      manager,
    );
  });

  it('saves a rounded down percentage while lessons are left', async () => {
    const { enrollmentService, certificateService, manager } =
      createServiceWith({});

    await enrollmentService.updateProgress(
      activeEnrollment,
      { completedLessons: 2, totalLessons: 3 },
      manager,
    );

    expect(manager.update).toHaveBeenCalledWith(Enrollment, 'enrollment-1', {
      progressPercent: 66,
    });
    expect(certificateService.issueCertificate).not.toHaveBeenCalled();
  });

  it('keeps a completed course completed when lessons are added', async () => {
    const { enrollmentService, manager } = createServiceWith({});

    await enrollmentService.updateProgress(
      { ...activeEnrollment, status: EnrollmentStatus.Completed },
      { completedLessons: 3, totalLessons: 4 },
      manager,
    );

    expect(manager.update).not.toHaveBeenCalled();
  });
});
