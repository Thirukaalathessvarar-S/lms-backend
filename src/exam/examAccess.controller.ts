import {
  Body,
  Controller,
  Delete,
  Get,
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
import { ExamBatchDto, examBatchSchema } from './dto/examBatch.dto.js';
import { ExamBatchResponseDto } from './dto/examBatchResponse.dto.js';
import {
  CreateExamOverrideDto,
  createExamOverrideSchema,
  UpdateExamOverrideDto,
  updateExamOverrideSchema,
} from './dto/examOverride.dto.js';
import { ExamOverrideResponseDto } from './dto/examOverrideResponse.dto.js';
import { ExamBatchService } from './examBatch.service.js';
import { ExamOverrideService } from './examOverride.service.js';

@Roles(Role.Teacher)
@Controller()
export class ExamAccessController {
  constructor(
    private readonly examBatchService: ExamBatchService,
    private readonly examOverrideService: ExamOverrideService,
  ) {}

  @Get('exams/:examId/batches')
  findExamBatches(
    @Param('examId', { schema: idSchema }) examId: string,
    @CurrentUser() user: LoggedInUser,
  ): Promise<ExamBatchResponseDto[]> {
    return this.examBatchService.findExamBatches(examId, user);
  }

  @ResponseMessage('exam time saved')
  @Put('exams/:examId/batches/:batchId')
  setBatchTime(
    @Param('examId', { schema: idSchema }) examId: string,
    @Param('batchId', { schema: idSchema }) batchId: string,
    @Body({ schema: examBatchSchema }) examBatchDto: ExamBatchDto,
    @CurrentUser() user: LoggedInUser,
  ): Promise<ExamBatchResponseDto> {
    return this.examBatchService.setBatchTime(
      { examId, batchId },
      examBatchDto,
      user,
    );
  }

  @ResponseMessage('batch removed from exam')
  @Delete('exams/:examId/batches/:batchId')
  removeBatchTime(
    @Param('examId', { schema: idSchema }) examId: string,
    @Param('batchId', { schema: idSchema }) batchId: string,
    @CurrentUser() user: LoggedInUser,
  ): Promise<void> {
    return this.examBatchService.removeBatchTime(examId, batchId, user);
  }

  @Get('exams/:examId/overrides')
  findOverrides(
    @Param('examId', { schema: idSchema }) examId: string,
    @Query({ schema: pageQuerySchema }) pageQuery: PageQueryDto,
    @CurrentUser() user: LoggedInUser,
  ): Promise<PagedResult<ExamOverrideResponseDto>> {
    return this.examOverrideService.findOverrides(examId, pageQuery, user);
  }

  @ResponseMessage('override created')
  @Post('exams/:examId/overrides')
  createOverride(
    @Param('examId', { schema: idSchema }) examId: string,
    @Body({ schema: createExamOverrideSchema })
    createExamOverrideDto: CreateExamOverrideDto,
    @CurrentUser() user: LoggedInUser,
  ): Promise<ExamOverrideResponseDto> {
    return this.examOverrideService.createOverride(
      examId,
      createExamOverrideDto,
      user,
    );
  }

  @ResponseMessage('override updated')
  @Patch('exam-overrides/:overrideId')
  updateOverride(
    @Param('overrideId', { schema: idSchema }) overrideId: string,
    @Body({ schema: updateExamOverrideSchema })
    updateExamOverrideDto: UpdateExamOverrideDto,
    @CurrentUser() user: LoggedInUser,
  ): Promise<ExamOverrideResponseDto> {
    return this.examOverrideService.updateOverride(
      overrideId,
      updateExamOverrideDto,
      user,
    );
  }

  @ResponseMessage('override removed')
  @Delete('exam-overrides/:overrideId')
  removeOverride(
    @Param('overrideId', { schema: idSchema }) overrideId: string,
    @CurrentUser() user: LoggedInUser,
  ): Promise<void> {
    return this.examOverrideService.removeOverride(overrideId, user);
  }
}
