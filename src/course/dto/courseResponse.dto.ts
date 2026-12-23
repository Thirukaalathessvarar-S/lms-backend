import { Course, CourseLevel, CourseStatus } from '../entity/course.entity.js';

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
    };
  }
}
