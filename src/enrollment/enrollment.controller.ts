import {
  Body,
  Controller,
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
import { CourseStudentResponseDto } from './dto/courseStudentResponse.dto.js';
import {
  CreateEnrollmentDto,
  createEnrollmentSchema,
} from './dto/createEnrollment.dto.js';
import { EnrollmentResponseDto } from './dto/enrollmentResponse.dto.js';
import { EnrollmentService } from './enrollment.service.js';

@Controller()
export class EnrollmentController {
  constructor(private readonly enrollmentService: EnrollmentService) {}

  @ResponseMessage('enrolled in course')
  @Post('enrollments')
  enroll(
    @Body({ schema: createEnrollmentSchema })
    createEnrollmentDto: CreateEnrollmentDto,
    @CurrentUser() user: LoggedInUser,
  ): Promise<EnrollmentResponseDto> {
    return this.enrollmentService.enroll(createEnrollmentDto.courseId, user);
  }

  @Get('enrollments/mine')
  findMyEnrollments(
    @Query({ schema: pageQuerySchema }) pageQuery: PageQueryDto,
    @CurrentUser() user: LoggedInUser,
  ): Promise<PagedResult<EnrollmentResponseDto>> {
    return this.enrollmentService.findMyEnrollments(user.id, pageQuery);
  }

  @ResponseMessage('enrollment cancelled')
  @Patch('enrollments/:enrollmentId/cancel')
  cancelEnrollment(
    @Param('enrollmentId', { schema: idSchema }) enrollmentId: string,
    @CurrentUser() user: LoggedInUser,
  ): Promise<void> {
    return this.enrollmentService.cancelEnrollment(enrollmentId, user.id);
  }

  @Roles(Role.Teacher)
  @Get('courses/:courseId/students')
  findCourseStudents(
    @Param('courseId', { schema: idSchema }) courseId: string,
    @Query({ schema: pageQuerySchema }) pageQuery: PageQueryDto,
    @CurrentUser() user: LoggedInUser,
  ): Promise<PagedResult<CourseStudentResponseDto>> {
    return this.enrollmentService.findCourseStudents(courseId, pageQuery, user);
  }
}
