import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import {
  type FindOptionsOrder,
  type FindOptionsWhere,
  ILike,
  In,
  IsNull,
  MoreThan,
  Repository,
} from 'typeorm';
import { PageQueryDto } from '../common/dto/pageQuery.dto.js';
import { escapeLikePattern } from '../common/utils/escapeLikePattern.js';
import { PagedResult } from '../common/utils/pagedResult.js';
import { Course, CourseStatus } from '../course/entity/course.entity.js';
import { Lesson, LessonType } from '../lesson/entity/lesson.entity.js';
import {
  CourseReview,
  ReviewStatus,
} from '../review/entity/courseReview.entity.js';
import { LessonPreviewDto } from './dto/lessonPreview.dto.js';
import { type LessonTotals, PublicCourseDto } from './dto/publicCourse.dto.js';
import {
  CourseSort,
  PublicCourseQueryDto,
} from './dto/publicCourseQuery.dto.js';
import { PublicLessonDto } from './dto/publicLesson.dto.js';
import { PublicReviewDto } from './dto/publicReview.dto.js';
import { PublicTeacherDto } from './dto/publicTeacher.dto.js';

const MAX_CATEGORIES = 100;
const MAX_TEACHER_COURSES = 50;
const NO_LESSONS: LessonTotals = { lessonCount: 0, totalDurationSeconds: 0 };

// The id comes last, so courses with the same value never swap pages
const ORDER_BY_SORT: Record<CourseSort, FindOptionsOrder<Course>> = {
  [CourseSort.Newest]: { publishedAt: 'DESC', id: 'ASC' },
  [CourseSort.Rating]: {
    ratingAverage: 'DESC',
    ratingCount: 'DESC',
    id: 'ASC',
  },
  [CourseSort.Price]: { price: 'ASC', id: 'ASC' },
};

type LessonTotalsRow = {
  courseId: string;
  lessonCount: string;
  totalDurationSeconds: string;
};

// Everything here can be read without a login. A course that is not live is
// "not found", so a visitor cannot tell that it exists.
@Injectable()
export class PublicCourseService {
  constructor(
    @InjectRepository(Course)
    private readonly courseRepository: Repository<Course>,
    @InjectRepository(Lesson)
    private readonly lessonRepository: Repository<Lesson>,
    @InjectRepository(CourseReview)
    private readonly reviewRepository: Repository<CourseReview>,
  ) {}

  async findCourses(
    courseQuery: PublicCourseQueryDto,
  ): Promise<PagedResult<PublicCourseDto>> {
    const [courses, total] = await this.courseRepository.findAndCount({
      where: this.createFilter(courseQuery),
      relations: { teacher: true },
      order: ORDER_BY_SORT[courseQuery.sort],
      skip: courseQuery.skip,
      take: courseQuery.limit,
    });
    const courseResponses = await this.addLessonTotals(courses);

    return new PagedResult(courseResponses, total, courseQuery.skip);
  }

  async findCategories(): Promise<string[]> {
    const rows = await this.courseRepository
      .createQueryBuilder('course')
      .select('course.category', 'category')
      .distinct()
      .where({ status: CourseStatus.Approved })
      .orderBy('course.category', 'ASC')
      .limit(MAX_CATEGORIES)
      .getRawMany<{ category: string }>();

    return rows.map((row) => row.category);
  }

  async findCourse(slug: string): Promise<PublicCourseDto> {
    const course = await this.courseRepository.findOne({
      where: { slug, status: CourseStatus.Approved },
      relations: { teacher: true },
    });
    if (!course) {
      throw new NotFoundException('Course not found');
    }
    const [courseResponse] = await this.addLessonTotals([course]);

    return courseResponse;
  }

  async findLessons(slug: string): Promise<PublicLessonDto[]> {
    const courseId = await this.findCourseIdOrFail(slug);
    const lessons = await this.lessonRepository.find({
      where: { courseId, cancelledAt: IsNull() },
      order: { order: 'ASC' },
    });

    return lessons.map((lesson) => PublicLessonDto.fromEntity(lesson));
  }

  async findReviews(
    slug: string,
    pageQuery: PageQueryDto,
  ): Promise<PagedResult<PublicReviewDto>> {
    const courseId = await this.findCourseIdOrFail(slug);
    const [reviews, total] = await this.reviewRepository.findAndCount({
      where: { courseId, status: ReviewStatus.Approved },
      relations: { student: true },
      order: { createdAt: 'DESC', id: 'ASC' },
      skip: pageQuery.skip,
      take: pageQuery.limit,
    });
    const reviewResponses = reviews.map((review) =>
      PublicReviewDto.fromEntity(review),
    );

    return new PagedResult(reviewResponses, total, pageQuery.skip);
  }

  async findLessonPreview(lessonId: string): Promise<LessonPreviewDto> {
    const lesson = await this.lessonRepository.findOneBy({
      id: lessonId,
      type: LessonType.Video,
      isFreePreview: true,
      course: { status: CourseStatus.Approved },
    });
    if (!lesson) {
      throw new NotFoundException('Lesson not found');
    }

    return LessonPreviewDto.fromEntity(lesson);
  }

  // Found through the courses, so an account without a live course cannot be
  // looked up. Only staff can own a course.
  async findTeacher(teacherId: string): Promise<PublicTeacherDto> {
    const courses = await this.courseRepository.find({
      where: { teacherId, status: CourseStatus.Approved },
      relations: { teacher: true },
      order: ORDER_BY_SORT[CourseSort.Newest],
      take: MAX_TEACHER_COURSES,
    });
    if (courses.length === 0) {
      throw new NotFoundException('Teacher not found');
    }
    const courseResponses = await this.addLessonTotals(courses);

    return PublicTeacherDto.fromEntity(courses[0].teacher, courseResponses);
  }

  private createFilter(
    courseQuery: PublicCourseQueryDto,
  ): FindOptionsWhere<Course> {
    const { search, category, level, isFree } = courseQuery;
    const where: FindOptionsWhere<Course> = { status: CourseStatus.Approved };
    if (search) {
      where.title = ILike(`%${escapeLikePattern(search)}%`);
    }
    if (category) {
      where.category = category;
    }
    if (level) {
      where.level = level;
    }
    if (isFree !== undefined) {
      where.price = isFree ? 0 : MoreThan(0);
    }

    return where;
  }

  private async findCourseIdOrFail(slug: string): Promise<string> {
    const course = await this.courseRepository.findOne({
      select: { id: true },
      where: { slug, status: CourseStatus.Approved },
    });
    if (!course) {
      throw new NotFoundException('Course not found');
    }

    return course.id;
  }

  private async addLessonTotals(courses: Course[]): Promise<PublicCourseDto[]> {
    const totalsByCourseId = await this.findLessonTotals(
      courses.map((course) => course.id),
    );

    return courses.map((course) =>
      PublicCourseDto.fromEntity(
        course,
        totalsByCourseId.get(course.id) ?? NO_LESSONS,
      ),
    );
  }

  // Counts the same lessons that the public lesson list shows
  private async findLessonTotals(
    courseIds: string[],
  ): Promise<Map<string, LessonTotals>> {
    const rows = await this.lessonRepository
      .createQueryBuilder('lesson')
      .select('lesson.courseId', 'courseId')
      .addSelect('COUNT(*)', 'lessonCount')
      .addSelect(
        'COALESCE(SUM(lesson.durationSeconds), 0)',
        'totalDurationSeconds',
      )
      .where({ courseId: In(courseIds), cancelledAt: IsNull() })
      .groupBy('lesson.courseId')
      .getRawMany<LessonTotalsRow>();

    // Postgres sends counts and sums as text
    return new Map(
      rows.map((row) => [
        row.courseId,
        {
          lessonCount: Number(row.lessonCount),
          totalDurationSeconds: Number(row.totalDurationSeconds),
        },
      ]),
    );
  }
}
