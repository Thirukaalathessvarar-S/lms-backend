import { ConflictException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, Repository } from 'typeorm';
import { CertificateService } from '../certificate/certificate.service.js';
import type { LoggedInUser } from '../common/decorators/currentUser.decorator.js';
import { PageQueryDto } from '../common/dto/pageQuery.dto.js';
import { isUniqueViolation } from '../common/utils/isUniqueViolation.js';
import { PagedResult } from '../common/utils/pagedResult.js';
import { CourseService } from '../course/course.service.js';
import { CourseStatus } from '../course/entity/course.entity.js';
import { EnrollmentResponseDto } from './dto/enrollmentResponse.dto.js';
import {
  Enrollment,
  EnrollmentStatus,
  EnrollmentType,
} from './entity/enrollment.entity.js';

const STATUSES_WITH_ACCESS = [
  EnrollmentStatus.Active,
  EnrollmentStatus.Completed,
];

export type LessonCounts = {
  completedLessons: number;
  totalLessons: number;
};

@Injectable()
export class EnrollmentService {
  constructor(
    @InjectRepository(Enrollment)
    private readonly enrollmentRepository: Repository<Enrollment>,
    private readonly courseService: CourseService,
    private readonly certificateService: CertificateService,
  ) {}

  async enroll(
    courseId: string,
    user: LoggedInUser,
  ): Promise<EnrollmentResponseDto> {
    const course = await this.courseService.findVisibleCourseOrFail(
      courseId,
      user,
    );
    if (course.status !== CourseStatus.Approved) {
      throw new ConflictException('This course is not open for enrollment');
    }
    if (course.price > 0) {
      throw new ConflictException('Paid courses cannot be joined yet');
    }

    const enrollment = this.enrollmentRepository.create({
      studentId: user.id,
      courseId,
      type: EnrollmentType.Free,
    });
    const savedEnrollment = await this.saveNewEnrollment(enrollment);

    return EnrollmentResponseDto.fromEntity(savedEnrollment);
  }

  async findMyEnrollments(
    studentId: string,
    pageQuery: PageQueryDto,
  ): Promise<PagedResult<EnrollmentResponseDto>> {
    const [enrollments, total] = await this.enrollmentRepository.findAndCount({
      where: { studentId },
      order: { enrolledAt: 'DESC', id: 'ASC' },
      skip: pageQuery.skip,
      take: pageQuery.limit,
    });
    const enrollmentResponses = enrollments.map(
      EnrollmentResponseDto.fromEntity,
    );

    return new PagedResult(enrollmentResponses, total, pageQuery.skip);
  }

  // Finds the enrollment only while it still gives access to the course
  async findCurrentEnrollment(
    studentId: string,
    courseId: string,
  ): Promise<Enrollment | null> {
    const enrollment = await this.enrollmentRepository.findOneBy({
      studentId,
      courseId,
    });
    if (!enrollment || !STATUSES_WITH_ACCESS.includes(enrollment.status)) {
      return null;
    }

    const hasExpired =
      enrollment.expiresAt !== null && enrollment.expiresAt < new Date();

    return hasExpired ? null : enrollment;
  }

  async recordLessonOpened(
    enrollmentId: string,
    manager: EntityManager,
  ): Promise<void> {
    await manager.update(Enrollment, enrollmentId, {
      lastAccessedAt: new Date(),
    });
  }

  async updateProgress(
    enrollment: Enrollment,
    lessonCounts: LessonCounts,
    manager: EntityManager,
  ): Promise<void> {
    // A completed course stays completed when the teacher adds lessons later
    if (enrollment.status === EnrollmentStatus.Completed) {
      return;
    }

    const { completedLessons, totalLessons } = lessonCounts;
    const hasCompletedAll =
      totalLessons > 0 && completedLessons >= totalLessons;
    if (hasCompletedAll) {
      await this.completeEnrollment(enrollment.id, manager);
      return;
    }

    const progressPercent = Math.floor(
      (completedLessons * 100) / Math.max(totalLessons, 1),
    );
    await manager.update(Enrollment, enrollment.id, { progressPercent });
  }

  private async completeEnrollment(
    enrollmentId: string,
    manager: EntityManager,
  ): Promise<void> {
    await manager.update(Enrollment, enrollmentId, {
      progressPercent: 100,
      status: EnrollmentStatus.Completed,
      completedAt: new Date(),
    });
    await this.certificateService.issueCertificate(enrollmentId, manager);
  }

  private async saveNewEnrollment(enrollment: Enrollment): Promise<Enrollment> {
    try {
      return await this.enrollmentRepository.save(enrollment);
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new ConflictException('You are already enrolled in this course');
      }
      throw error;
    }
  }
}
