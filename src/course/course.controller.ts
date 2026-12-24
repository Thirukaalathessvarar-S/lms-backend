import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { Role } from '../common/constants/role.js';
import {
  CurrentUser,
  type LoggedInUser,
} from '../common/decorators/currentUser.decorator.js';
import { ResponseMessage } from '../common/decorators/responseMessage.decorator.js';
import { Roles } from '../common/decorators/roles.decorator.js';
import { PageQueryDto, pageQuerySchema } from '../common/dto/pageQuery.dto.js';
import { idSchema } from '../common/schema/idSchema.js';
import type { PagedResult } from '../common/utils/pagedResult.js';
import { CourseService } from './course.service.js';
import { CourseResponseDto } from './dto/courseResponse.dto.js';
import { CreateCourseDto, createCourseSchema } from './dto/createCourse.dto.js';
import { ReviewNoteDto, reviewNoteSchema } from './dto/reviewNote.dto.js';
import { UpdateCourseDto, updateCourseSchema } from './dto/updateCourse.dto.js';

@Controller('courses')
export class CourseController {
  constructor(private readonly courseService: CourseService) {}

  @Get()
  findLiveCourses(
    @Query({ schema: pageQuerySchema }) pageQuery: PageQueryDto,
  ): Promise<PagedResult<CourseResponseDto>> {
    return this.courseService.findLiveCourses(pageQuery);
  }

  @Roles(Role.Teacher)
  @Get('mine')
  findMyCourses(
    @Query({ schema: pageQuerySchema }) pageQuery: PageQueryDto,
    @CurrentUser() user: LoggedInUser,
  ): Promise<PagedResult<CourseResponseDto>> {
    return this.courseService.findMyCourses(user.id, pageQuery);
  }

  @Roles(Role.Admin)
  @Get('pending')
  findPendingCourses(
    @Query({ schema: pageQuerySchema }) pageQuery: PageQueryDto,
  ): Promise<PagedResult<CourseResponseDto>> {
    return this.courseService.findPendingCourses(pageQuery);
  }

  @Get(':courseId')
  findCourse(
    @Param('courseId', { schema: idSchema }) courseId: string,
    @CurrentUser() user: LoggedInUser,
  ): Promise<CourseResponseDto> {
    return this.courseService.findCourse(courseId, user);
  }

  @Roles(Role.Teacher)
  @ResponseMessage('course created')
  @Post()
  createCourse(
    @Body({ schema: createCourseSchema }) createCourseDto: CreateCourseDto,
    @CurrentUser() user: LoggedInUser,
  ): Promise<CourseResponseDto> {
    return this.courseService.createCourse(createCourseDto, user.id);
  }

  @Roles(Role.Teacher)
  @ResponseMessage('course updated')
  @Patch(':courseId')
  updateCourse(
    @Param('courseId', { schema: idSchema }) courseId: string,
    @Body({ schema: updateCourseSchema }) updateCourseDto: UpdateCourseDto,
    @CurrentUser() user: LoggedInUser,
  ): Promise<CourseResponseDto> {
    return this.courseService.updateCourse(courseId, updateCourseDto, user);
  }

  @Roles(Role.Teacher)
  @ResponseMessage('course deleted')
  @Delete(':courseId')
  removeCourse(
    @Param('courseId', { schema: idSchema }) courseId: string,
    @CurrentUser() user: LoggedInUser,
  ): Promise<void> {
    return this.courseService.removeCourse(courseId, user);
  }

  @Roles(Role.Teacher)
  @ResponseMessage('course unpublished')
  @Patch(':courseId/unpublish')
  unpublishCourse(
    @Param('courseId', { schema: idSchema }) courseId: string,
    @CurrentUser() user: LoggedInUser,
  ): Promise<CourseResponseDto> {
    return this.courseService.unpublishCourse(courseId, user);
  }

  @Roles(Role.Teacher)
  @ResponseMessage('course published')
  @Patch(':courseId/publish')
  publishCourse(
    @Param('courseId', { schema: idSchema }) courseId: string,
    @CurrentUser() user: LoggedInUser,
  ): Promise<CourseResponseDto> {
    return this.courseService.publishCourse(courseId, user);
  }

  @Roles(Role.Teacher)
  @ResponseMessage('course submitted for review')
  @Patch(':courseId/submit')
  submitForReview(
    @Param('courseId', { schema: idSchema }) courseId: string,
    @CurrentUser() user: LoggedInUser,
  ): Promise<CourseResponseDto> {
    return this.courseService.submitForReview(courseId, user);
  }

  @Roles(Role.Admin)
  @ResponseMessage('course approved')
  @Patch(':courseId/approve')
  approveCourse(
    @Param('courseId', { schema: idSchema }) courseId: string,
    @CurrentUser() user: LoggedInUser,
  ): Promise<CourseResponseDto> {
    return this.courseService.approveCourse(courseId, user.id);
  }

  @Roles(Role.Admin)
  @ResponseMessage('course rejected')
  @Patch(':courseId/reject')
  rejectCourse(
    @Param('courseId', { schema: idSchema }) courseId: string,
    @Body({ schema: reviewNoteSchema }) reviewNoteDto: ReviewNoteDto,
    @CurrentUser() user: LoggedInUser,
  ): Promise<CourseResponseDto> {
    return this.courseService.rejectCourse(
      courseId,
      reviewNoteDto.reviewNote,
      user.id,
    );
  }

  @Roles(Role.Admin)
  @ResponseMessage('changes requested')
  @Patch(':courseId/request-changes')
  requestChanges(
    @Param('courseId', { schema: idSchema }) courseId: string,
    @Body({ schema: reviewNoteSchema }) reviewNoteDto: ReviewNoteDto,
    @CurrentUser() user: LoggedInUser,
  ): Promise<CourseResponseDto> {
    return this.courseService.requestChanges(
      courseId,
      reviewNoteDto.reviewNote,
      user.id,
    );
  }
}
