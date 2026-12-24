import {
  Body,
  Controller,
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
import { DownloadResponseDto } from '../storage/dto/downloadResponse.dto.js';
import {
  UploadRequestDto,
  uploadRequestSchema,
} from '../storage/dto/uploadRequest.dto.js';
import { UploadResponseDto } from '../storage/dto/uploadResponse.dto.js';
import { FileQueryDto, fileQuerySchema } from '../storage/dto/fileQuery.dto.js';
import {
  GradeSubmissionDto,
  gradeSubmissionSchema,
} from './dto/gradeSubmission.dto.js';
import {
  SaveSubmissionDto,
  saveSubmissionSchema,
} from './dto/saveSubmission.dto.js';
import { SubmissionResponseDto } from './dto/submissionResponse.dto.js';
import { GradingService } from './grading.service.js';
import { SubmissionService } from './submission.service.js';

@Controller()
export class SubmissionController {
  constructor(
    private readonly submissionService: SubmissionService,
    private readonly gradingService: GradingService,
  ) {}

  @Get('assignments/:assignmentId/submission')
  findMySubmission(
    @Param('assignmentId', { schema: idSchema }) assignmentId: string,
    @CurrentUser() user: LoggedInUser,
  ): Promise<SubmissionResponseDto> {
    return this.submissionService.findMySubmission(assignmentId, user);
  }

  @ResponseMessage('answer saved')
  @Put('assignments/:assignmentId/submission')
  saveSubmission(
    @Param('assignmentId', { schema: idSchema }) assignmentId: string,
    @Body({ schema: saveSubmissionSchema })
    saveSubmissionDto: SaveSubmissionDto,
    @CurrentUser() user: LoggedInUser,
  ): Promise<SubmissionResponseDto> {
    return this.submissionService.saveSubmission(
      assignmentId,
      saveSubmissionDto,
      user,
    );
  }

  @ResponseMessage('upload link created')
  @HttpCode(HttpStatus.OK)
  @Post('assignments/:assignmentId/submission/uploads')
  createUpload(
    @Param('assignmentId', { schema: idSchema }) assignmentId: string,
    @Body({ schema: uploadRequestSchema }) uploadRequestDto: UploadRequestDto,
    @CurrentUser() user: LoggedInUser,
  ): Promise<UploadResponseDto> {
    return this.submissionService.createUpload(
      assignmentId,
      uploadRequestDto,
      user,
    );
  }

  @ResponseMessage('assignment submitted')
  @HttpCode(HttpStatus.OK)
  @Post('assignments/:assignmentId/submission/submit')
  submit(
    @Param('assignmentId', { schema: idSchema }) assignmentId: string,
    @CurrentUser() user: LoggedInUser,
  ): Promise<SubmissionResponseDto> {
    return this.submissionService.submit(assignmentId, user);
  }

  @Roles(Role.Teacher)
  @Get('assignments/:assignmentId/submissions')
  findSubmissions(
    @Param('assignmentId', { schema: idSchema }) assignmentId: string,
    @Query({ schema: pageQuerySchema }) pageQuery: PageQueryDto,
    @CurrentUser() user: LoggedInUser,
  ): Promise<PagedResult<SubmissionResponseDto>> {
    return this.gradingService.findSubmissions(assignmentId, pageQuery, user);
  }

  @Get('submissions/:submissionId')
  findSubmission(
    @Param('submissionId', { schema: idSchema }) submissionId: string,
    @CurrentUser() user: LoggedInUser,
  ): Promise<SubmissionResponseDto> {
    return this.gradingService.findSubmission(submissionId, user);
  }

  @Get('submissions/:submissionId/file')
  createFileDownload(
    @Param('submissionId', { schema: idSchema }) submissionId: string,
    @Query({ schema: fileQuerySchema }) fileQuery: FileQueryDto,
    @CurrentUser() user: LoggedInUser,
  ): Promise<DownloadResponseDto> {
    return this.gradingService.createFileDownload(
      submissionId,
      fileQuery.key,
      user,
    );
  }

  @Roles(Role.Teacher)
  @ResponseMessage('submission graded')
  @Patch('submissions/:submissionId/grade')
  gradeSubmission(
    @Param('submissionId', { schema: idSchema }) submissionId: string,
    @Body({ schema: gradeSubmissionSchema })
    gradeSubmissionDto: GradeSubmissionDto,
    @CurrentUser() user: LoggedInUser,
  ): Promise<SubmissionResponseDto> {
    return this.gradingService.gradeSubmission(
      submissionId,
      gradeSubmissionDto,
      user,
    );
  }

  @Roles(Role.Teacher)
  @ResponseMessage('submission returned')
  @Patch('submissions/:submissionId/return')
  returnSubmission(
    @Param('submissionId', { schema: idSchema }) submissionId: string,
    @CurrentUser() user: LoggedInUser,
  ): Promise<SubmissionResponseDto> {
    return this.gradingService.returnSubmission(submissionId, user);
  }
}
