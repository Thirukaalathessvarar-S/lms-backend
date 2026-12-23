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
import { CreateLessonDto, createLessonSchema } from './dto/createLesson.dto.js';
import { LessonOutlineDto } from './dto/lessonOutline.dto.js';
import { LessonResponseDto } from './dto/lessonResponse.dto.js';
import { ProgressResponseDto } from './dto/progressResponse.dto.js';
import { UpdateLessonDto, updateLessonSchema } from './dto/updateLesson.dto.js';
import {
  UpdateProgressDto,
  updateProgressSchema,
} from './dto/updateProgress.dto.js';
import { LessonService } from './lesson.service.js';
import { LessonProgressService } from './lessonProgress.service.js';

@Controller()
export class LessonController {
  constructor(
    private readonly lessonService: LessonService,
    private readonly lessonProgressService: LessonProgressService,
  ) {}

  @Get('courses/:courseId/lessons')
  findCourseLessons(
    @Param('courseId', { schema: idSchema }) courseId: string,
    @CurrentUser() user: LoggedInUser,
  ): Promise<LessonOutlineDto[]> {
    return this.lessonService.findCourseLessons(courseId, user);
  }

  @Roles(Role.Teacher)
  @ResponseMessage('lesson created')
  @Post('courses/:courseId/lessons')
  createLesson(
    @Param('courseId', { schema: idSchema }) courseId: string,
    @Body({ schema: createLessonSchema }) createLessonDto: CreateLessonDto,
    @CurrentUser() user: LoggedInUser,
  ): Promise<LessonResponseDto> {
    return this.lessonService.createLesson(courseId, createLessonDto, user);
  }

  @Get('lessons/:lessonId')
  openLesson(
    @Param('lessonId', { schema: idSchema }) lessonId: string,
    @CurrentUser() user: LoggedInUser,
  ): Promise<LessonResponseDto> {
    return this.lessonService.openLesson(lessonId, user);
  }

  @Roles(Role.Teacher)
  @ResponseMessage('lesson updated')
  @Patch('lessons/:lessonId')
  updateLesson(
    @Param('lessonId', { schema: idSchema }) lessonId: string,
    @Body({ schema: updateLessonSchema }) updateLessonDto: UpdateLessonDto,
    @CurrentUser() user: LoggedInUser,
  ): Promise<LessonResponseDto> {
    return this.lessonService.updateLesson(lessonId, updateLessonDto, user);
  }

  @Roles(Role.Teacher)
  @ResponseMessage('lesson deleted')
  @Delete('lessons/:lessonId')
  removeLesson(
    @Param('lessonId', { schema: idSchema }) lessonId: string,
    @CurrentUser() user: LoggedInUser,
  ): Promise<void> {
    return this.lessonService.removeLesson(lessonId, user);
  }

  @ResponseMessage('progress saved')
  @Patch('lessons/:lessonId/progress')
  updateProgress(
    @Param('lessonId', { schema: idSchema }) lessonId: string,
    @Body({ schema: updateProgressSchema })
    updateProgressDto: UpdateProgressDto,
    @CurrentUser() user: LoggedInUser,
  ): Promise<ProgressResponseDto> {
    return this.lessonProgressService.updateProgress(
      lessonId,
      updateProgressDto,
      user,
    );
  }
}
