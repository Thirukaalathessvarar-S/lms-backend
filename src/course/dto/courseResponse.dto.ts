import { Course, CourseLevel, CourseStatus } from '../entity/course.entity.js';
import { CourseRevision } from '../entity/courseRevision.entity.js';

export class CourseResponseDto {
  id: string;
  title: string;
  slug: string;
  description: string;
  thumbnailUrl: string | null;
  category: string;
  level: CourseLevel;
  price: number;
  teacherId: string;
  status: CourseStatus;
  reviewNote: string | null;
  ratingAverage: number;
  ratingCount: number;
  publishedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
  // Set when these values wait for approval and are not live yet
  revisionId: string | null;

  static fromEntity(course: Course): CourseResponseDto {
    return {
      id: course.id,
      title: course.title,
      slug: course.slug,
      description: course.description,
      thumbnailUrl: course.thumbnailUrl,
      category: course.category,
      level: course.level,
      price: course.price,
      teacherId: course.teacherId,
      status: course.status,
      reviewNote: course.reviewNote,
      ratingAverage: course.ratingAverage,
      ratingCount: course.ratingCount,
      publishedAt: course.publishedAt,
      createdAt: course.createdAt,
      updatedAt: course.updatedAt,
      revisionId: null,
    };
  }

  static fromRevision(
    course: Course,
    revision: CourseRevision,
  ): CourseResponseDto {
    return {
      ...CourseResponseDto.fromEntity(course),
      title: revision.title ?? course.title,
      description: revision.description ?? course.description,
      thumbnailUrl: revision.thumbnailUrl ?? course.thumbnailUrl,
      category: revision.category ?? course.category,
      level: revision.level ?? course.level,
      price: revision.price ?? course.price,
      revisionId: revision.id,
    };
  }
}
