import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
} from '@nestjs/common';
import { Role } from '../common/constants/role.js';
import {
  CurrentUser,
  type LoggedInUser,
} from '../common/decorators/currentUser.decorator.js';
import { ResponseMessage } from '../common/decorators/responseMessage.decorator.js';
import { Roles } from '../common/decorators/roles.decorator.js';
import { idSchema } from '../common/schema/idSchema.js';
import { CreateExamDto, createExamSchema } from './dto/createExam.dto.js';
import { ExamResponseDto } from './dto/examResponse.dto.js';
import { UpdateExamDto, updateExamSchema } from './dto/updateExam.dto.js';
import { ExamService } from './exam.service.js';

@Controller()
export class ExamController {
  constructor(private readonly examService: ExamService) {}

  @Get('courses/:courseId/exams')
  findCourseExams(
    @Param('courseId', { schema: idSchema }) courseId: string,
    @CurrentUser() user: LoggedInUser,
  ): Promise<ExamResponseDto[]> {
    return this.examService.findCourseExams(courseId, user);
  }

  @Roles(Role.Teacher)
  @Get('courses/:courseId/exams/deleted')
  findDeletedExams(
    @Param('courseId', { schema: idSchema }) courseId: string,
    @CurrentUser() user: LoggedInUser,
  ): Promise<ExamResponseDto[]> {
    return this.examService.findDeletedExams(courseId, user);
  }

  @Roles(Role.Teacher)
  @ResponseMessage('exam created')
  @Post('courses/:courseId/exams')
  createExam(
    @Param('courseId', { schema: idSchema }) courseId: string,
    @Body({ schema: createExamSchema }) createExamDto: CreateExamDto,
    @CurrentUser() user: LoggedInUser,
  ): Promise<ExamResponseDto> {
    return this.examService.createExam(courseId, createExamDto, user);
  }

  @Get('exams/:examId')
  findExam(
    @Param('examId', { schema: idSchema }) examId: string,
    @CurrentUser() user: LoggedInUser,
  ): Promise<ExamResponseDto> {
    return this.examService.findExam(examId, user);
  }

  @Roles(Role.Teacher)
  @ResponseMessage('exam updated')
  @Patch('exams/:examId')
  updateExam(
    @Param('examId', { schema: idSchema }) examId: string,
    @Body({ schema: updateExamSchema }) updateExamDto: UpdateExamDto,
    @CurrentUser() user: LoggedInUser,
  ): Promise<ExamResponseDto> {
    return this.examService.updateExam(examId, updateExamDto, user);
  }

  @Roles(Role.Teacher)
  @ResponseMessage('exam deleted')
  @Delete('exams/:examId')
  removeExam(
    @Param('examId', { schema: idSchema }) examId: string,
    @CurrentUser() user: LoggedInUser,
  ): Promise<void> {
    return this.examService.removeExam(examId, user);
  }

  @Roles(Role.Teacher)
  @ResponseMessage('exam restored')
  @Patch('exams/:examId/restore')
  restoreExam(
    @Param('examId', { schema: idSchema }) examId: string,
    @CurrentUser() user: LoggedInUser,
  ): Promise<void> {
    return this.examService.restoreExam(examId, user);
  }
}
