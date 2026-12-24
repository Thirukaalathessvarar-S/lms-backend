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
import { AssignmentService } from './assignment.service.js';
import { AssignmentResponseDto } from './dto/assignmentResponse.dto.js';
import {
  CreateAssignmentDto,
  createAssignmentSchema,
} from './dto/createAssignment.dto.js';
import {
  UpdateAssignmentDto,
  updateAssignmentSchema,
} from './dto/updateAssignment.dto.js';

@Controller()
export class AssignmentController {
  constructor(private readonly assignmentService: AssignmentService) {}

  @Get('courses/:courseId/assignments')
  findCourseAssignments(
    @Param('courseId', { schema: idSchema }) courseId: string,
    @CurrentUser() user: LoggedInUser,
  ): Promise<AssignmentResponseDto[]> {
    return this.assignmentService.findCourseAssignments(courseId, user);
  }

  @Roles(Role.Teacher)
  @Get('courses/:courseId/assignments/deleted')
  findDeletedAssignments(
    @Param('courseId', { schema: idSchema }) courseId: string,
    @CurrentUser() user: LoggedInUser,
  ): Promise<AssignmentResponseDto[]> {
    return this.assignmentService.findDeletedAssignments(courseId, user);
  }

  @Roles(Role.Teacher)
  @ResponseMessage('assignment created')
  @Post('courses/:courseId/assignments')
  createAssignment(
    @Param('courseId', { schema: idSchema }) courseId: string,
    @Body({ schema: createAssignmentSchema })
    createAssignmentDto: CreateAssignmentDto,
    @CurrentUser() user: LoggedInUser,
  ): Promise<AssignmentResponseDto> {
    return this.assignmentService.createAssignment(
      courseId,
      createAssignmentDto,
      user,
    );
  }

  @Get('assignments/:assignmentId')
  findAssignment(
    @Param('assignmentId', { schema: idSchema }) assignmentId: string,
    @CurrentUser() user: LoggedInUser,
  ): Promise<AssignmentResponseDto> {
    return this.assignmentService.findAssignment(assignmentId, user);
  }

  @Roles(Role.Teacher)
  @ResponseMessage('assignment updated')
  @Patch('assignments/:assignmentId')
  updateAssignment(
    @Param('assignmentId', { schema: idSchema }) assignmentId: string,
    @Body({ schema: updateAssignmentSchema })
    updateAssignmentDto: UpdateAssignmentDto,
    @CurrentUser() user: LoggedInUser,
  ): Promise<AssignmentResponseDto> {
    return this.assignmentService.updateAssignment(
      assignmentId,
      updateAssignmentDto,
      user,
    );
  }

  @Roles(Role.Teacher)
  @ResponseMessage('assignment deleted')
  @Delete('assignments/:assignmentId')
  removeAssignment(
    @Param('assignmentId', { schema: idSchema }) assignmentId: string,
    @CurrentUser() user: LoggedInUser,
  ): Promise<void> {
    return this.assignmentService.removeAssignment(assignmentId, user);
  }

  @Roles(Role.Teacher)
  @ResponseMessage('assignment restored')
  @Patch('assignments/:assignmentId/restore')
  restoreAssignment(
    @Param('assignmentId', { schema: idSchema }) assignmentId: string,
    @CurrentUser() user: LoggedInUser,
  ): Promise<void> {
    return this.assignmentService.restoreAssignment(assignmentId, user);
  }
}
