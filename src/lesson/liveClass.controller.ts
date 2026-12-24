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
import {
  CreateLiveClassDto,
  createLiveClassSchema,
} from './dto/createLiveClass.dto.js';
import { LessonResponseDto } from './dto/lessonResponse.dto.js';
import {
  UpdateLiveClassDto,
  updateLiveClassSchema,
} from './dto/updateLiveClass.dto.js';
import { LiveClassService } from './liveClass.service.js';

// Students see live classes in the lesson list and open them like any lesson
@Roles(Role.Teacher)
@Controller()
export class LiveClassController {
  constructor(private readonly liveClassService: LiveClassService) {}

  @Get('courses/:courseId/live-classes/deleted')
  findDeletedLiveClasses(
    @Param('courseId', { schema: idSchema }) courseId: string,
    @CurrentUser() user: LoggedInUser,
  ): Promise<LessonResponseDto[]> {
    return this.liveClassService.findDeletedLiveClasses(courseId, user);
  }

  @ResponseMessage('live class created')
  @Post('courses/:courseId/live-classes')
  createLiveClass(
    @Param('courseId', { schema: idSchema }) courseId: string,
    @Body({ schema: createLiveClassSchema })
    createLiveClassDto: CreateLiveClassDto,
    @CurrentUser() user: LoggedInUser,
  ): Promise<LessonResponseDto> {
    return this.liveClassService.createLiveClass(
      courseId,
      createLiveClassDto,
      user,
    );
  }

  @ResponseMessage('live class updated')
  @Patch('live-classes/:lessonId')
  updateLiveClass(
    @Param('lessonId', { schema: idSchema }) lessonId: string,
    @Body({ schema: updateLiveClassSchema })
    updateLiveClassDto: UpdateLiveClassDto,
    @CurrentUser() user: LoggedInUser,
  ): Promise<LessonResponseDto> {
    return this.liveClassService.updateLiveClass(
      lessonId,
      updateLiveClassDto,
      user,
    );
  }

  @ResponseMessage('live class cancelled')
  @Patch('live-classes/:lessonId/cancel')
  cancelLiveClass(
    @Param('lessonId', { schema: idSchema }) lessonId: string,
    @CurrentUser() user: LoggedInUser,
  ): Promise<LessonResponseDto> {
    return this.liveClassService.cancelLiveClass(lessonId, user);
  }

  @ResponseMessage('live class restored')
  @Patch('live-classes/:lessonId/restore')
  restoreLiveClass(
    @Param('lessonId', { schema: idSchema }) lessonId: string,
    @CurrentUser() user: LoggedInUser,
  ): Promise<LessonResponseDto> {
    return this.liveClassService.restoreLiveClass(lessonId, user);
  }

  @ResponseMessage('live class deleted')
  @Delete('live-classes/:lessonId')
  removeLiveClass(
    @Param('lessonId', { schema: idSchema }) lessonId: string,
    @CurrentUser() user: LoggedInUser,
  ): Promise<void> {
    return this.liveClassService.removeLiveClass(lessonId, user);
  }
}
