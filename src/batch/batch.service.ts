import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { type EntityManager, In, Repository } from 'typeorm';
import type { LoggedInUser } from '../common/decorators/currentUser.decorator.js';
import { PageQueryDto } from '../common/dto/pageQuery.dto.js';
import { AppEventName } from '../common/event/appEvent.js';
import {
  type Transaction,
  TransactionService,
} from '../common/transaction/transaction.service.js';
import { PagedResult } from '../common/utils/pagedResult.js';
import { CourseService } from '../course/course.service.js';
import { Course } from '../course/entity/course.entity.js';
import {
  Enrollment,
  EnrollmentStatus,
} from '../enrollment/entity/enrollment.entity.js';
import { BatchResponseDto } from './dto/batchResponse.dto.js';
import { BatchStudentResponseDto } from './dto/batchStudentResponse.dto.js';
import { Batch } from './entity/batch.entity.js';
import { BatchStudent } from './entity/batchStudent.entity.js';
import { assignToSmallest, type BatchSize } from './utils/assignToSmallest.js';

const MAX_BATCHES_PER_COURSE = 100;
const ENROLLED_STATUSES = [EnrollmentStatus.Active, EnrollmentStatus.Completed];

@Injectable()
export class BatchService {
  constructor(
    @InjectRepository(Batch)
    private readonly batchRepository: Repository<Batch>,
    @InjectRepository(BatchStudent)
    private readonly batchStudentRepository: Repository<BatchStudent>,
    private readonly transactionService: TransactionService,
    private readonly courseService: CourseService,
  ) {}

  async findCourseBatches(
    courseId: string,
    user: LoggedInUser,
  ): Promise<BatchResponseDto[]> {
    await this.courseService.findEditableCourseOrFail(courseId, user);
    const batches = await this.batchRepository.find({
      where: { courseId },
      order: { createdAt: 'ASC', id: 'ASC' },
      take: MAX_BATCHES_PER_COURSE,
    });

    return batches.map((batch) => BatchResponseDto.fromEntity(batch));
  }

  async findMyBatch(
    courseId: string,
    studentId: string,
  ): Promise<BatchResponseDto> {
    const batchStudent = await this.batchStudentRepository.findOne({
      where: { courseId, studentId },
      relations: { batch: true },
    });
    if (!batchStudent) {
      throw new NotFoundException('You are not in a batch of this course');
    }

    return BatchResponseDto.fromEntity(batchStudent.batch);
  }

  async findBatch(
    batchId: string,
    user: LoggedInUser,
  ): Promise<BatchResponseDto> {
    const batch = await this.findEditableBatchOrFail(batchId, user);

    return BatchResponseDto.fromEntity(batch);
  }

  async findBatchStudents(
    batchId: string,
    pageQuery: PageQueryDto,
    user: LoggedInUser,
  ): Promise<PagedResult<BatchStudentResponseDto>> {
    await this.findEditableBatchOrFail(batchId, user);
    const [batchStudents, total] =
      await this.batchStudentRepository.findAndCount({
        where: { batchId },
        relations: { student: true },
        order: { student: { firstName: 'ASC' }, id: 'ASC' },
        skip: pageQuery.skip,
        take: pageQuery.limit,
      });
    const studentResponses = batchStudents.map((batchStudent) =>
      BatchStudentResponseDto.fromEntity(batchStudent),
    );

    return new PagedResult(studentResponses, total, pageQuery.skip);
  }

  async createBatch(
    courseId: string,
    name: string,
    user: LoggedInUser,
  ): Promise<BatchResponseDto> {
    await this.courseService.findEditableCourseOrFail(courseId, user);
    const batchCount = await this.batchRepository.countBy({ courseId });
    if (batchCount >= MAX_BATCHES_PER_COURSE) {
      throw new ConflictException(
        `A course can have at most ${MAX_BATCHES_PER_COURSE} batches`,
      );
    }

    const batch = await this.batchRepository.save({ courseId, name });

    return BatchResponseDto.fromEntity(batch);
  }

  async renameBatch(
    batchId: string,
    name: string,
    user: LoggedInUser,
  ): Promise<BatchResponseDto> {
    const batch = await this.findEditableBatchOrFail(batchId, user);

    batch.name = name;
    const savedBatch = await this.batchRepository.save(batch);

    return BatchResponseDto.fromEntity(savedBatch);
  }

  // Its students are left without a batch, ready for the next split
  async removeBatch(batchId: string, user: LoggedInUser): Promise<void> {
    const batch = await this.findEditableBatchOrFail(batchId, user);

    await this.transactionService.run(async ({ manager }) => {
      await this.lockCourse(batch.courseId, manager);
      await manager.delete(BatchStudent, { batchId });
      await manager.softDelete(Batch, batchId);
    });
  }

  async splitStudents(courseId: string, user: LoggedInUser): Promise<void> {
    await this.courseService.findEditableCourseOrFail(courseId, user);

    await this.transactionService.run(async (transaction) => {
      const { manager } = transaction;
      await this.lockCourse(courseId, manager);
      const batchSizes = await this.findBatchSizes(courseId, manager);
      if (batchSizes.length === 0) {
        throw new ConflictException('Create a batch first');
      }

      const studentIds = await this.findStudentIdsWithoutBatch(
        courseId,
        manager,
      );
      await this.addStudents(
        courseId,
        assignToSmallest(studentIds, batchSizes),
        transaction,
      );
    });
  }

  // Also moves a student who is already in another batch of the course
  async addStudent(
    batchId: string,
    studentId: string,
    user: LoggedInUser,
  ): Promise<void> {
    const { courseId } = await this.findEditableBatchOrFail(batchId, user);

    await this.transactionService.run(async (transaction) => {
      const { manager } = transaction;
      await this.lockCourse(courseId, manager);
      const isEnrolled = await manager.existsBy(Enrollment, {
        courseId,
        studentId,
        status: In(ENROLLED_STATUSES),
      });
      if (!isEnrolled) {
        throw new ConflictException('This student is not in the course');
      }

      await manager.delete(BatchStudent, { courseId, studentId });
      await this.addStudents(courseId, [{ studentId, batchId }], transaction);
    });
  }

  async removeStudent(
    batchId: string,
    studentId: string,
    user: LoggedInUser,
  ): Promise<void> {
    await this.findEditableBatchOrFail(batchId, user);

    const removed = await this.batchStudentRepository.delete({
      batchId,
      studentId,
    });
    if (!removed.affected) {
      throw new NotFoundException('This student is not in the batch');
    }
  }

  // Does nothing when the course has no batches
  async addNewStudent(
    courseId: string,
    studentId: string,
    transaction: Transaction,
  ): Promise<void> {
    await this.lockCourse(courseId, transaction.manager);
    const batchSizes = await this.findBatchSizes(courseId, transaction.manager);
    if (batchSizes.length === 0) {
      return;
    }

    await this.addStudents(
      courseId,
      assignToSmallest([studentId], batchSizes),
      transaction,
    );
  }

  async removeFromCourse(
    courseId: string,
    studentId: string,
    manager: EntityManager,
  ): Promise<void> {
    await manager.delete(BatchStudent, { courseId, studentId });
  }

  async findEditableBatchOrFail(
    batchId: string,
    user: LoggedInUser,
  ): Promise<Batch> {
    const batch = await this.batchRepository.findOneBy({ id: batchId });
    if (!batch) {
      throw new NotFoundException('Batch not found');
    }
    await this.courseService.findEditableCourseOrFail(batch.courseId, user);

    return batch;
  }

  // Changes to the batches of one course wait for each other. Otherwise two of
  // them could both pick the same smallest batch.
  private async lockCourse(
    courseId: string,
    manager: EntityManager,
  ): Promise<void> {
    await manager.findOne(Course, {
      where: { id: courseId },
      lock: { mode: 'pessimistic_write' },
    });
  }

  private findBatchSizes(
    courseId: string,
    manager: EntityManager,
  ): Promise<BatchSize[]> {
    return manager.query(
      `SELECT batch.id AS "batchId", count(student.id)::int AS "studentCount"
       FROM batches batch
       LEFT JOIN batch_students student ON student."batchId" = batch.id
       WHERE batch."courseId" = $1 AND batch."deletedAt" IS NULL
       GROUP BY batch.id
       ORDER BY batch."createdAt", batch.id`,
      [courseId],
    );
  }

  private async findStudentIdsWithoutBatch(
    courseId: string,
    manager: EntityManager,
  ): Promise<string[]> {
    const enrollments = await manager.find(Enrollment, {
      select: { id: true, studentId: true },
      where: { courseId, status: In(ENROLLED_STATUSES) },
      order: { enrolledAt: 'ASC', id: 'ASC' },
    });
    const batchStudents = await manager.findBy(BatchStudent, { courseId });
    const batchedIds = new Set(
      batchStudents.map((batchStudent) => batchStudent.studentId),
    );

    return enrollments
      .map((enrollment) => enrollment.studentId)
      .filter((studentId) => !batchedIds.has(studentId));
  }

  private async addStudents(
    courseId: string,
    places: { studentId: string; batchId: string }[],
    { manager, addEvent }: Transaction,
  ): Promise<void> {
    if (places.length === 0) {
      return;
    }

    await manager.insert(
      BatchStudent,
      places.map((place) => ({ ...place, courseId })),
    );
    addEvent({
      name: AppEventName.BatchStudentAdded,
      recipients: { userIds: places.map((place) => place.studentId) },
      details: {},
      link: `/courses/${courseId}`,
    });
  }
}
