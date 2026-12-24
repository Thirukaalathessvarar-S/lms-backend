import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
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
import {
  ReviewNoteDto,
  reviewNoteSchema,
} from '../course/dto/reviewNote.dto.js';
import { RevisionResponseDto } from './dto/revisionResponse.dto.js';
import { RevisionSummaryDto } from './dto/revisionSummary.dto.js';
import { RevisionService } from './revision.service.js';
import { RevisionApprovalService } from './revisionApproval.service.js';

@Roles(Role.Teacher)
@Controller()
export class RevisionController {
  constructor(
    private readonly revisionService: RevisionService,
    private readonly revisionApprovalService: RevisionApprovalService,
  ) {}

  @Get('courses/:courseId/revision')
  findOpenRevision(
    @Param('courseId', { schema: idSchema }) courseId: string,
    @CurrentUser() user: LoggedInUser,
  ): Promise<RevisionResponseDto> {
    return this.revisionService.findOpenRevision(courseId, user);
  }

  @Roles(Role.Admin)
  @Get('revisions/pending')
  findPendingRevisions(
    @Query({ schema: pageQuerySchema }) pageQuery: PageQueryDto,
  ): Promise<PagedResult<RevisionSummaryDto>> {
    return this.revisionService.findPendingRevisions(pageQuery);
  }

  @Get('revisions/:revisionId')
  findRevision(
    @Param('revisionId', { schema: idSchema }) revisionId: string,
    @CurrentUser() user: LoggedInUser,
  ): Promise<RevisionResponseDto> {
    return this.revisionService.findRevision(revisionId, user);
  }

  @ResponseMessage('changes submitted for review')
  @Patch('revisions/:revisionId/submit')
  submitRevision(
    @Param('revisionId', { schema: idSchema }) revisionId: string,
    @CurrentUser() user: LoggedInUser,
  ): Promise<RevisionSummaryDto> {
    return this.revisionService.submitRevision(revisionId, user);
  }

  @ResponseMessage('changes discarded')
  @Delete('revisions/:revisionId')
  discardRevision(
    @Param('revisionId', { schema: idSchema }) revisionId: string,
    @CurrentUser() user: LoggedInUser,
  ): Promise<void> {
    return this.revisionService.discardRevision(revisionId, user);
  }

  @Roles(Role.Admin)
  @ResponseMessage('changes approved')
  @Patch('revisions/:revisionId/approve')
  approveRevision(
    @Param('revisionId', { schema: idSchema }) revisionId: string,
    @CurrentUser() user: LoggedInUser,
  ): Promise<RevisionSummaryDto> {
    return this.revisionApprovalService.approveRevision(revisionId, user.id);
  }

  @Roles(Role.Admin)
  @ResponseMessage('changes rejected')
  @Patch('revisions/:revisionId/reject')
  rejectRevision(
    @Param('revisionId', { schema: idSchema }) revisionId: string,
    @Body({ schema: reviewNoteSchema }) reviewNoteDto: ReviewNoteDto,
    @CurrentUser() user: LoggedInUser,
  ): Promise<RevisionSummaryDto> {
    return this.revisionApprovalService.rejectRevision(
      revisionId,
      reviewNoteDto.reviewNote,
      user.id,
    );
  }

  @Roles(Role.Admin)
  @ResponseMessage('changes requested')
  @Patch('revisions/:revisionId/request-changes')
  requestChanges(
    @Param('revisionId', { schema: idSchema }) revisionId: string,
    @Body({ schema: reviewNoteSchema }) reviewNoteDto: ReviewNoteDto,
    @CurrentUser() user: LoggedInUser,
  ): Promise<RevisionSummaryDto> {
    return this.revisionApprovalService.requestChanges(
      revisionId,
      reviewNoteDto.reviewNote,
      user.id,
    );
  }
}
