import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Param,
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
  UploadRequestDto,
  uploadRequestSchema,
} from '../storage/dto/uploadRequest.dto.js';
import { UploadResponseDto } from '../storage/dto/uploadResponse.dto.js';
import { QuestionFileService } from './questionFile.service.js';

@Controller()
export class QuestionController {
  constructor(private readonly questionFileService: QuestionFileService) {}

  @Roles(Role.Teacher)
  @ResponseMessage('upload link created')
  @HttpCode(HttpStatus.OK)
  @Post('courses/:courseId/question-uploads')
  createUpload(
    @Param('courseId', { schema: idSchema }) courseId: string,
    @Body({ schema: uploadRequestSchema }) uploadRequestDto: UploadRequestDto,
    @CurrentUser() user: LoggedInUser,
  ): Promise<UploadResponseDto> {
    return this.questionFileService.createUpload(
      courseId,
      uploadRequestDto,
      user,
    );
  }
}
