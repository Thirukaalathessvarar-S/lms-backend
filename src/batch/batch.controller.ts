import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Put,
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
import { BatchService } from './batch.service.js';
import { BatchNameDto, batchNameSchema } from './dto/batchName.dto.js';
import { BatchResponseDto } from './dto/batchResponse.dto.js';
import { BatchStudentResponseDto } from './dto/batchStudentResponse.dto.js';

@Controller()
export class BatchController {
  constructor(private readonly batchService: BatchService) {}

  @Get('courses/:courseId/batches/mine')
  findMyBatch(
    @Param('courseId', { schema: idSchema }) courseId: string,
    @CurrentUser() user: LoggedInUser,
  ): Promise<BatchResponseDto> {
    return this.batchService.findMyBatch(courseId, user.id);
  }

  @Roles(Role.Teacher)
  @Get('courses/:courseId/batches')
  findCourseBatches(
    @Param('courseId', { schema: idSchema }) courseId: string,
    @CurrentUser() user: LoggedInUser,
  ): Promise<BatchResponseDto[]> {
    return this.batchService.findCourseBatches(courseId, user);
  }

  @Roles(Role.Teacher)
  @ResponseMessage('students divided over the batches')
  @HttpCode(HttpStatus.OK)
  @Post('courses/:courseId/batches/split')
  splitStudents(
    @Param('courseId', { schema: idSchema }) courseId: string,
    @CurrentUser() user: LoggedInUser,
  ): Promise<void> {
    return this.batchService.splitStudents(courseId, user);
  }

  @Roles(Role.Teacher)
  @ResponseMessage('batch created')
  @Post('courses/:courseId/batches')
  createBatch(
    @Param('courseId', { schema: idSchema }) courseId: string,
    @Body({ schema: batchNameSchema }) batchNameDto: BatchNameDto,
    @CurrentUser() user: LoggedInUser,
  ): Promise<BatchResponseDto> {
    return this.batchService.createBatch(courseId, batchNameDto.name, user);
  }

  @Roles(Role.Teacher)
  @Get('batches/:batchId')
  findBatch(
    @Param('batchId', { schema: idSchema }) batchId: string,
    @CurrentUser() user: LoggedInUser,
  ): Promise<BatchResponseDto> {
    return this.batchService.findBatch(batchId, user);
  }

  @Roles(Role.Teacher)
  @Get('batches/:batchId/students')
  findBatchStudents(
    @Param('batchId', { schema: idSchema }) batchId: string,
    @Query({ schema: pageQuerySchema }) pageQuery: PageQueryDto,
    @CurrentUser() user: LoggedInUser,
  ): Promise<PagedResult<BatchStudentResponseDto>> {
    return this.batchService.findBatchStudents(batchId, pageQuery, user);
  }

  @Roles(Role.Teacher)
  @ResponseMessage('batch renamed')
  @Patch('batches/:batchId')
  renameBatch(
    @Param('batchId', { schema: idSchema }) batchId: string,
    @Body({ schema: batchNameSchema }) batchNameDto: BatchNameDto,
    @CurrentUser() user: LoggedInUser,
  ): Promise<BatchResponseDto> {
    return this.batchService.renameBatch(batchId, batchNameDto.name, user);
  }

  @Roles(Role.Teacher)
  @ResponseMessage('batch deleted')
  @Delete('batches/:batchId')
  removeBatch(
    @Param('batchId', { schema: idSchema }) batchId: string,
    @CurrentUser() user: LoggedInUser,
  ): Promise<void> {
    return this.batchService.removeBatch(batchId, user);
  }

  @Roles(Role.Teacher)
  @ResponseMessage('student added to batch')
  @Put('batches/:batchId/students/:studentId')
  addStudent(
    @Param('batchId', { schema: idSchema }) batchId: string,
    @Param('studentId', { schema: idSchema }) studentId: string,
    @CurrentUser() user: LoggedInUser,
  ): Promise<void> {
    return this.batchService.addStudent(batchId, studentId, user);
  }

  @Roles(Role.Teacher)
  @ResponseMessage('student removed from batch')
  @Delete('batches/:batchId/students/:studentId')
  removeStudent(
    @Param('batchId', { schema: idSchema }) batchId: string,
    @Param('studentId', { schema: idSchema }) studentId: string,
    @CurrentUser() user: LoggedInUser,
  ): Promise<void> {
    return this.batchService.removeStudent(batchId, studentId, user);
  }
}
