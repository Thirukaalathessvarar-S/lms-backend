import { Course, CourseLevel } from '../../course/entity/course.entity.js';
import { PublicTeacherSummaryDto } from './publicTeacherSummary.dto.js';

export type LessonTotals = {
  lessonCount: number;
  totalDurationSeconds: number;
};

// Anyone can read this, so it lists its fields one by one
export class PublicCourseDto {
  id: string;
  title: string;
  slug: string;
  description: string;
  thumbnailUrl: string | null;
  category: string;
  level: CourseLevel;
  price: number;
  ratingAverage: number;
  ratingCount: number;
  publishedAt: Date | null;
  lessonCount: number;
  totalDurationSeconds: number;
  teacher: PublicTeacherSummaryDto;

  static fromEntity(course: Course, totals: LessonTotals): PublicCourseDto {
    return {
      id: course.id,
      title: course.title,
      slug: course.slug,
      description: course.description,
      thumbnailUrl: course.thumbnailUrl,
      category: course.category,
      level: course.level,
      price: course.price,
      ratingAverage: course.ratingAverage,
      ratingCount: course.ratingCount,
      publishedAt: course.publishedAt,
      lessonCount: totals.lessonCount,
      totalDurationSeconds: totals.totalDurationSeconds,
      teacher: PublicTeacherSummaryDto.fromEntity(course.teacher),
    };
  }
}
