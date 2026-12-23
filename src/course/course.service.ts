import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import {
  EntityManager,
  type FindOptionsOrder,
  type FindOptionsWhere,
  Repository,
} from 'typeorm';
import { Role } from '../common/constants/role.js';
import type { LoggedInUser } from '../common/decorators/currentUser.decorator.js';
import { PageQueryDto } from '../common/dto/pageQuery.dto.js';
import { hasMinimumRole } from '../common/utils/hasMinimumRole.js';
import { isCourseStaff } from '../common/utils/isCourseStaff.js';
import { isUniqueViolation } from '../common/utils/isUniqueViolation.js';
import { makeSlug } from '../common/utils/makeSlug.js';
import { PagedResult } from '../common/utils/pagedResult.js';
import { CourseResponseDto } from './dto/courseResponse.dto.js';
import { CreateCourseDto } from './dto/createCourse.dto.js';
import { UpdateCourseDto } from './dto/updateCourse.dto.js';
import { Course, CourseStatus } from './entity/course.entity.js';

const SUBMITTABLE_STATUSES = [
  CourseStatus.Draft,
  CourseStatus.Rejected,
  CourseStatus.ChangesRequested,
];

@Injectable()
export class CourseService {
  constructor(
    @InjectRepository(Course)
    private readonly courseRepository: Repository<Course>,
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
    const course = this.courseRepository.create({
      title: createCourseDto.title,
      slug: makeSlug(createCourseDto.title),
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

    course.title = updateCourseDto.title ?? course.title;
    course.description = updateCourseDto.description ?? course.description;
    course.thumbnailUrl = updateCourseDto.thumbnailUrl ?? course.thumbnailUrl;
    course.category = updateCourseDto.category ?? course.category;
    course.level = updateCourseDto.level ?? course.level;
    course.price = updateCourseDto.price ?? course.price;
    course.status = this.findStatusAfterEdit(course, user);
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
    const savedCourse = await this.courseRepository.save(course);

    return CourseResponseDto.fromEntity(savedCourse);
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
    const savedCourse = await this.courseRepository.save(course);

    return CourseResponseDto.fromEntity(savedCourse);
  }

  rejectCourse(
    courseId: string,
    reviewNote: string,
    adminId: string,
  ): Promise<CourseResponseDto> {
    return this.sendBackToTeacher(courseId, {
      status: CourseStatus.Rejected,
      reviewNote,
      reviewedById: adminId,
    });
  }

  requestChanges(
    courseId: string,
    reviewNote: string,
    adminId: string,
  ): Promise<CourseResponseDto> {
    return this.sendBackToTeacher(courseId, {
      status: CourseStatus.ChangesRequested,
      reviewNote,
      reviewedById: adminId,
    });
  }

  async findVisibleCourseOrFail(
    courseId: string,
    user: LoggedInUser,
  ): Promise<Course> {
    const course = await this.findCourseOrFail(courseId);
    const isLive = course.status === CourseStatus.Approved;
    if (!isLive && !isCourseStaff(course, user)) {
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

  // Lessons are part of the course, so changing one also needs a new approval
  async recordLessonEdit(
    course: Course,
    user: LoggedInUser,
    manager: EntityManager,
  ): Promise<void> {
    const status = this.findStatusAfterEdit(course, user);
    if (status !== course.status) {
      await manager.update(Course, course.id, { status });
    }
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
    const courseResponses = courses.map(CourseResponseDto.fromEntity);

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

  private findStatusAfterEdit(
    course: Course,
    user: LoggedInUser,
  ): CourseStatus {
    const isLive = course.status === CourseStatus.Approved;
    const isAdmin = hasMinimumRole(user.role, Role.Admin);
    if (isLive && !isAdmin) {
      return CourseStatus.Pending;
    }

    return course.status;
  }

  private async sendBackToTeacher(
    courseId: string,
    decision: Pick<Course, 'status' | 'reviewNote' | 'reviewedById'>,
  ): Promise<CourseResponseDto> {
    const course = await this.findPendingCourseOrFail(courseId);

    course.status = decision.status;
    course.reviewNote = decision.reviewNote;
    course.reviewedById = decision.reviewedById;
    const savedCourse = await this.courseRepository.save(course);

    return CourseResponseDto.fromEntity(savedCourse);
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
