import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import {
  type EntityTarget,
  type FindOptionsOrder,
  type FindOptionsWhere,
  In,
  Not,
  Repository,
} from 'typeorm';
import type { LoggedInUser } from '../common/decorators/currentUser.decorator.js';
import { PageQueryDto } from '../common/dto/pageQuery.dto.js';
import { AppEventName } from '../common/event/appEvent.js';
import {
  type Transaction,
  TransactionService,
} from '../common/transaction/transaction.service.js';
import { isCourseStaff } from '../common/utils/isCourseStaff.js';
import { isUniqueViolation } from '../common/utils/isUniqueViolation.js';
import { makeSlug } from '../common/utils/makeSlug.js';
import { PagedResult } from '../common/utils/pagedResult.js';
import {
  Enrollment,
  EnrollmentStatus,
} from '../enrollment/entity/enrollment.entity.js';
import { Lesson } from '../lesson/entity/lesson.entity.js';
import { CourseRevisionService } from './courseRevision.service.js';
import { CourseResponseDto } from './dto/courseResponse.dto.js';
import { CreateCourseDto } from './dto/createCourse.dto.js';
import { UpdateCourseDto } from './dto/updateCourse.dto.js';
import { Course, CourseStatus } from './entity/course.entity.js';
import {
  CourseRevision,
  RevisionStatus,
} from './entity/courseRevision.entity.js';
import type { RevisionItem } from './entity/revisionItem.js';

const SUBMITTABLE_STATUSES = [
  CourseStatus.Draft,
  CourseStatus.Rejected,
  CourseStatus.ChangesRequested,
];

// `/public/courses/categories` is a route, so a course cannot have this address
const RESERVED_SLUGS = ['categories'];

@Injectable()
export class CourseService {
  constructor(
    @InjectRepository(Course)
    private readonly courseRepository: Repository<Course>,
    @InjectRepository(Enrollment)
    private readonly enrollmentRepository: Repository<Enrollment>,
    private readonly transactionService: TransactionService,
    private readonly courseRevisionService: CourseRevisionService,
  ) {}

  findLiveCourses(
    pageQuery: PageQueryDto,
  ): Promise<PagedResult<CourseResponseDto>> {
    return this.findCoursePage({ status: CourseStatus.Approved }, pageQuery, {
      publishedAt: 'DESC',
      id: 'ASC',
    });
  }

  findMyCourses(
    teacherId: string,
    pageQuery: PageQueryDto,
  ): Promise<PagedResult<CourseResponseDto>> {
    return this.findCoursePage({ teacherId }, pageQuery, {
      createdAt: 'DESC',
      id: 'ASC',
    });
  }

  findPendingCourses(
    pageQuery: PageQueryDto,
  ): Promise<PagedResult<CourseResponseDto>> {
    return this.findCoursePage({ status: CourseStatus.Pending }, pageQuery, {
      updatedAt: 'ASC',
      id: 'ASC',
    });
  }

  async findCourse(
    courseId: string,
    user: LoggedInUser,
  ): Promise<CourseResponseDto> {
    const course = await this.findVisibleCourseOrFail(courseId, user);

    return CourseResponseDto.fromEntity(course);
  }

  async createCourse(
    createCourseDto: CreateCourseDto,
    teacherId: string,
  ): Promise<CourseResponseDto> {
    const slug = makeSlug(createCourseDto.title);
    if (RESERVED_SLUGS.includes(slug)) {
      throw new ConflictException('This title cannot be used');
    }

    const course = this.courseRepository.create({
      title: createCourseDto.title,
      slug,
      description: createCourseDto.description,
      thumbnailUrl: createCourseDto.thumbnailUrl,
      category: createCourseDto.category,
      level: createCourseDto.level,
      price: createCourseDto.price,
      teacherId,
    });
    const savedCourse = await this.saveNewCourse(course);

    return CourseResponseDto.fromEntity(savedCourse);
  }

  // The slug stays the same when the title changes, so shared links keep working
  async updateCourse(
    courseId: string,
    updateCourseDto: UpdateCourseDto,
    user: LoggedInUser,
  ): Promise<CourseResponseDto> {
    const course = await this.findEditableCourseOrFail(courseId, user);
    if (this.courseRevisionService.needsRevision(course, user)) {
      return this.saveInRevision(course, updateCourseDto);
    }

    course.title = updateCourseDto.title ?? course.title;
    course.description = updateCourseDto.description ?? course.description;
    course.thumbnailUrl = updateCourseDto.thumbnailUrl ?? course.thumbnailUrl;
    course.category = updateCourseDto.category ?? course.category;
    course.level = updateCourseDto.level ?? course.level;
    course.price = updateCourseDto.price ?? course.price;
    const savedCourse = await this.courseRepository.save(course);

    return CourseResponseDto.fromEntity(savedCourse);
  }

  async submitForReview(
    courseId: string,
    user: LoggedInUser,
  ): Promise<CourseResponseDto> {
    const course = await this.findEditableCourseOrFail(courseId, user);
    if (!SUBMITTABLE_STATUSES.includes(course.status)) {
      throw new ConflictException('This course cannot be submitted now');
    }

    course.status = CourseStatus.Pending;

    return this.transactionService.run(async (transaction) => {
      transaction.addEvent({
        name: AppEventName.CourseSubmitted,
        recipients: { includesAdmins: true },
        details: { courseTitle: course.title },
        link: `/courses/${course.id}`,
      });

      return this.saveCourse(course, transaction);
    });
  }

  async approveCourse(
    courseId: string,
    adminId: string,
  ): Promise<CourseResponseDto> {
    const course = await this.findPendingCourseOrFail(courseId);

    course.status = CourseStatus.Approved;
    course.reviewNote = null;
    course.reviewedById = adminId;
    course.publishedAt = course.publishedAt ?? new Date();

    return this.saveAndTellTeacher(course, AppEventName.CourseApproved);
  }

  async rejectCourse(
    courseId: string,
    reviewNote: string,
    adminId: string,
  ): Promise<CourseResponseDto> {
    const course = await this.findPendingCourseOrFail(courseId);

    course.status = CourseStatus.Rejected;
    course.reviewNote = reviewNote;
    course.reviewedById = adminId;

    return this.saveAndTellTeacher(course, AppEventName.CourseRejected);
  }

  async requestChanges(
    courseId: string,
    reviewNote: string,
    adminId: string,
  ): Promise<CourseResponseDto> {
    const course = await this.findPendingCourseOrFail(courseId);

    course.status = CourseStatus.ChangesRequested;
    course.reviewNote = reviewNote;
    course.reviewedById = adminId;

    return this.saveAndTellTeacher(course, AppEventName.CourseChangesRequested);
  }

  async unpublishCourse(
    courseId: string,
    user: LoggedInUser,
  ): Promise<CourseResponseDto> {
    const course = await this.findEditableCourseOrFail(courseId, user);
    if (course.status !== CourseStatus.Approved) {
      throw new ConflictException('Only an approved course can be unpublished');
    }

    course.status = CourseStatus.Unpublished;
    if (course.teacherId === user.id) {
      return this.transactionService.run((transaction) =>
        this.saveCourse(course, transaction),
      );
    }

    return this.saveAndTellTeacher(course, AppEventName.CourseUnpublished);
  }

  async publishCourse(
    courseId: string,
    user: LoggedInUser,
  ): Promise<CourseResponseDto> {
    const course = await this.findEditableCourseOrFail(courseId, user);
    if (course.status !== CourseStatus.Unpublished) {
      throw new ConflictException(
        'Only an unpublished course can be published',
      );
    }

    course.status = CourseStatus.Approved;
    const savedCourse = await this.courseRepository.save(course);

    return CourseResponseDto.fromEntity(savedCourse);
  }

  async removeCourse(courseId: string, user: LoggedInUser): Promise<void> {
    const course = await this.findEditableCourseOrFail(courseId, user);

    await this.transactionService.run(async (transaction) => {
      const { manager, addEvent } = transaction;
      // An enrollment locks the course too, so nobody can join while it is deleted
      await manager.findOne(Course, {
        where: { id: courseId },
        lock: { mode: 'pessimistic_write' },
      });
      const hasHadStudents = await manager.existsBy(Enrollment, { courseId });
      if (hasHadStudents) {
        throw new ConflictException(
          'This course has had students. Unpublish it instead',
        );
      }

      await manager.delete(CourseRevision, {
        courseId,
        status: Not(RevisionStatus.Approved),
      });
      await manager.softDelete(Lesson, { courseId });
      await manager.softDelete(Course, courseId);
      if (course.teacherId !== user.id) {
        addEvent({
          name: AppEventName.CourseDeleted,
          recipients: { userIds: [course.teacherId] },
          details: { courseTitle: course.title },
          link: '/courses/mine',
        });
      }
    });
  }

  async findVisibleCourseOrFail(
    courseId: string,
    user: LoggedInUser,
  ): Promise<Course> {
    const course = await this.findCourseOrFail(courseId);
    const isLive = course.status === CourseStatus.Approved;
    if (isLive || isCourseStaff(course, user)) {
      return course;
    }

    const isStudent = await this.isStudentOfUnpublished(course, user.id);
    if (!isStudent) {
      throw new NotFoundException('Course not found');
    }

    return course;
  }

  async findEditableCourseOrFail(
    courseId: string,
    user: LoggedInUser,
  ): Promise<Course> {
    const course = await this.findCourseOrFail(courseId);
    if (!isCourseStaff(course, user)) {
      throw new ForbiddenException('You can edit only your own courses');
    }

    return course;
  }

  // Finds the course of a lesson, quiz, assignment or exam. A new one is not
  // live yet, so its course is known only from the revision that holds it.
  async findEditableCourseOfItemOrFail<Content extends object>(
    itemEntity: EntityTarget<RevisionItem<Content>>,
    item: { id: string; liveCourseId: string | undefined },
    user: LoggedInUser,
  ): Promise<Course> {
    if (item.liveCourseId) {
      return this.findEditableCourseOrFail(item.liveCourseId, user);
    }

    const newItem = await this.courseRevisionService.findOpenItem(
      itemEntity,
      item.id,
      this.courseRepository.manager,
    );
    if (!newItem) {
      throw new NotFoundException('Not found in any course');
    }

    return this.findEditableCourseOrFail(newItem.revision.courseId, user);
  }

  private async findCoursePage(
    where: FindOptionsWhere<Course>,
    pageQuery: PageQueryDto,
    order: FindOptionsOrder<Course>,
  ): Promise<PagedResult<CourseResponseDto>> {
    const [courses, total] = await this.courseRepository.findAndCount({
      where,
      order,
      skip: pageQuery.skip,
      take: pageQuery.limit,
    });
    const courseResponses = courses.map((course) =>
      CourseResponseDto.fromEntity(course),
    );

    return new PagedResult(courseResponses, total, pageQuery.skip);
  }

  private async saveNewCourse(course: Course): Promise<Course> {
    try {
      return await this.courseRepository.save(course);
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new ConflictException('A course with this title already exists');
      }
      throw error;
    }
  }

  private async saveInRevision(
    course: Course,
    updateCourseDto: UpdateCourseDto,
  ): Promise<CourseResponseDto> {
    const revision = await this.transactionService.run(({ manager }) =>
      this.courseRevisionService.saveCourseChanges(
        course.id,
        updateCourseDto,
        manager,
      ),
    );

    return CourseResponseDto.fromRevision(course, revision);
  }

  private saveAndTellTeacher(
    course: Course,
    eventName: AppEventName,
  ): Promise<CourseResponseDto> {
    return this.transactionService.run(async (transaction) => {
      transaction.addEvent({
        name: eventName,
        recipients: { userIds: [course.teacherId] },
        details: {
          courseTitle: course.title,
          reason: course.reviewNote ?? undefined,
        },
        link: `/courses/${course.id}`,
      });

      return this.saveCourse(course, transaction);
    });
  }

  private async saveCourse(
    course: Course,
    { manager }: Transaction,
  ): Promise<CourseResponseDto> {
    const savedCourse = await manager.save(course);

    return CourseResponseDto.fromEntity(savedCourse);
  }

  // Students who joined before the course was unpublished keep everything
  private async isStudentOfUnpublished(
    course: Course,
    userId: string,
  ): Promise<boolean> {
    if (course.status !== CourseStatus.Unpublished) {
      return false;
    }

    return this.enrollmentRepository.existsBy({
      courseId: course.id,
      studentId: userId,
      status: In([EnrollmentStatus.Active, EnrollmentStatus.Completed]),
    });
  }

  private async findPendingCourseOrFail(courseId: string): Promise<Course> {
    const course = await this.findCourseOrFail(courseId);
    if (course.status !== CourseStatus.Pending) {
      throw new ConflictException('Only a pending course can be reviewed');
    }

    return course;
  }

  private async findCourseOrFail(courseId: string): Promise<Course> {
    const course = await this.courseRepository.findOneBy({ id: courseId });
    if (!course) {
      throw new NotFoundException('Course not found');
    }

    return course;
  }
}
