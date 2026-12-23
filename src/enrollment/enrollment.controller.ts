import { Body, Controller, Get, Post, Query } from '@nestjs/common';
import {
  CurrentUser,
  type LoggedInUser,
} from '../common/decorators/currentUser.decorator.js';
import { ResponseMessage } from '../common/decorators/responseMessage.decorator.js';
import { PageQueryDto, pageQuerySchema } from '../common/dto/pageQuery.dto.js';
import type { PagedResult } from '../common/utils/pagedResult.js';
import {
  CreateEnrollmentDto,
  createEnrollmentSchema,
} from './dto/createEnrollment.dto.js';
import { EnrollmentResponseDto } from './dto/enrollmentResponse.dto.js';
import { EnrollmentService } from './enrollment.service.js';

@Controller('enrollments')
export class EnrollmentController {
  constructor(private readonly enrollmentService: EnrollmentService) {}

  @ResponseMessage('enrolled in course')
  @Post()
  enroll(
    @Body({ schema: createEnrollmentSchema })
    createEnrollmentDto: CreateEnrollmentDto,
    @CurrentUser() user: LoggedInUser,
  ): Promise<EnrollmentResponseDto> {
    return this.enrollmentService.enroll(createEnrollmentDto.courseId, user);
  }

  @Get('mine')
  findMyEnrollments(
    @Query({ schema: pageQuerySchema }) pageQuery: PageQueryDto,
    @CurrentUser() user: LoggedInUser,
  ): Promise<PagedResult<EnrollmentResponseDto>> {
    return this.enrollmentService.findMyEnrollments(user.id, pageQuery);
  }
}
