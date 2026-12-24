import { Controller, Get, Param, Query, UseInterceptors } from '@nestjs/common';
import { Public } from '../common/decorators/public.decorator.js';
import { PageQueryDto, pageQuerySchema } from '../common/dto/pageQuery.dto.js';
import { idSchema } from '../common/schema/idSchema.js';
import type { PagedResult } from '../common/utils/pagedResult.js';
import { courseSlugSchema } from './dto/courseSlug.schema.js';
import { LessonPreviewDto } from './dto/lessonPreview.dto.js';
import { PublicCourseDto } from './dto/publicCourse.dto.js';
import {
  PublicCourseQueryDto,
  publicCourseQuerySchema,
} from './dto/publicCourseQuery.dto.js';
import { PublicLessonDto } from './dto/publicLesson.dto.js';
import { PublicReviewDto } from './dto/publicReview.dto.js';
import { PublicTeacherDto } from './dto/publicTeacher.dto.js';
import { PublicCacheInterceptor } from './publicCache.interceptor.js';
import { PublicCourseService } from './publicCourse.service.js';

@Controller('public')
@UseInterceptors(PublicCacheInterceptor)
export class PublicCourseController {
  constructor(private readonly publicCourseService: PublicCourseService) {}

  @Public()
  @Get('courses')
  findCourses(
    @Query({ schema: publicCourseQuerySchema })
    courseQuery: PublicCourseQueryDto,
  ): Promise<PagedResult<PublicCourseDto>> {
    return this.publicCourseService.findCourses(courseQuery);
  }

  @Public()
  @Get('courses/categories')
  findCategories(): Promise<string[]> {
    return this.publicCourseService.findCategories();
  }

  @Public()
  @Get('courses/:slug')
  findCourse(
    @Param('slug', { schema: courseSlugSchema }) slug: string,
  ): Promise<PublicCourseDto> {
    return this.publicCourseService.findCourse(slug);
  }

  @Public()
  @Get('courses/:slug/lessons')
  findLessons(
    @Param('slug', { schema: courseSlugSchema }) slug: string,
  ): Promise<PublicLessonDto[]> {
    return this.publicCourseService.findLessons(slug);
  }

  @Public()
  @Get('courses/:slug/reviews')
  findReviews(
    @Param('slug', { schema: courseSlugSchema }) slug: string,
    @Query({ schema: pageQuerySchema }) pageQuery: PageQueryDto,
  ): Promise<PagedResult<PublicReviewDto>> {
    return this.publicCourseService.findReviews(slug, pageQuery);
  }

  @Public()
  @Get('lessons/:lessonId/preview')
  findLessonPreview(
    @Param('lessonId', { schema: idSchema }) lessonId: string,
  ): Promise<LessonPreviewDto> {
    return this.publicCourseService.findLessonPreview(lessonId);
  }

  @Public()
  @Get('teachers/:teacherId')
  findTeacher(
    @Param('teacherId', { schema: idSchema }) teacherId: string,
  ): Promise<PublicTeacherDto> {
    return this.publicCourseService.findTeacher(teacherId);
  }
}
