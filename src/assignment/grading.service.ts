import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { type EntityManager, Not, Repository } from 'typeorm';
import type { LoggedInUser } from '../common/decorators/currentUser.decorator.js';
import { PageQueryDto } from '../common/dto/pageQuery.dto.js';
import { AppEventName } from '../common/event/appEvent.js';
import { TransactionService } from '../common/transaction/transaction.service.js';
import { isCourseStaff } from '../common/utils/isCourseStaff.js';
import { PagedResult } from '../common/utils/pagedResult.js';
import { CompletionService } from '../completion/completion.service.js';
import { CourseService } from '../course/course.service.js';
import { DownloadResponseDto } from '../storage/dto/downloadResponse.dto.js';
import { StorageService } from '../storage/storage.service.js';
import { AssignmentService } from './assignment.service.js';
import { GradeSubmissionDto } from './dto/gradeSubmission.dto.js';
import { SubmissionResponseDto } from './dto/submissionResponse.dto.js';
import {
  AssignmentSubmission,
  SubmissionStatus,
} from './entity/assignmentSubmission.entity.js';

@Injectable()
export class GradingService {
  constructor(
    @InjectRepository(AssignmentSubmission)
    private readonly submissionRepository: Repository<AssignmentSubmission>,
    private readonly transactionService: TransactionService,
    private readonly courseService: CourseService,
    private readonly assignmentService: AssignmentService,
    private readonly completionService: CompletionService,
    private readonly storageService: StorageService,
  ) {}

  async findSubmissions(
    assignmentId: string,
    pageQuery: PageQueryDto,
    user: LoggedInUser,
  ): Promise<PagedResult<SubmissionResponseDto>> {
    const assignment =
      await this.assignmentService.findAssignmentOrFail(assignmentId);
    await this.courseService.findEditableCourseOrFail(
      assignment.courseId,
      user,
    );
    const [submissions, total] = await this.submissionRepository.findAndCount({
      // Only the student sees a draft
      where: { assignmentId, status: Not(SubmissionStatus.Draft) },
      order: { submittedAt: 'ASC', id: 'ASC' },
      skip: pageQuery.skip,
      take: pageQuery.limit,
    });
    const submissionResponses = submissions.map((submission) =>
      SubmissionResponseDto.fromEntity(submission),
    );

    return new PagedResult(submissionResponses, total, pageQuery.skip);
  }

  async findSubmission(
    submissionId: string,
    user: LoggedInUser,
  ): Promise<SubmissionResponseDto> {
    const submission = await this.findVisibleSubmissionOrFail(
      submissionId,
      user,
    );

    return submission.studentId === user.id
      ? SubmissionResponseDto.forStudent(submission)
      : SubmissionResponseDto.fromEntity(submission);
  }

  async createFileDownload(
    submissionId: string,
    fileKey: string,
    user: LoggedInUser,
  ): Promise<DownloadResponseDto> {
    const submission = await this.findVisibleSubmissionOrFail(
      submissionId,
      user,
    );
    const file = submission.files.find(({ key }) => key === fileKey);
    if (!file) {
      throw new NotFoundException('File not found');
    }
    const downloadUrl = await this.storageService.createDownloadUrl(file);

    return { downloadUrl };
  }

  async gradeSubmission(
    submissionId: string,
    gradeSubmissionDto: GradeSubmissionDto,
    user: LoggedInUser,
  ): Promise<SubmissionResponseDto> {
    const { assignment } = await this.findGradableOrFail(submissionId, user);
    if (gradeSubmissionDto.marks > assignment.maxMarks) {
      throw new BadRequestException(
        `The highest marks for this assignment are ${assignment.maxMarks}`,
      );
    }

    return this.transactionService.run(async (transaction) => {
      const submission = await this.lockSubmission(
        submissionId,
        transaction.manager,
      );
      submission.marks = gradeSubmissionDto.marks;
      submission.feedback = gradeSubmissionDto.feedback;
      submission.gradedById = user.id;
      submission.gradedAt = new Date();
      // Returned work stays returned when the teacher corrects the marks
      if (submission.status === SubmissionStatus.Submitted) {
        submission.status = SubmissionStatus.Graded;
      }
      const savedSubmission = await transaction.manager.save(submission);
      await this.completionService.updateStudents(
        assignment.courseId,
        [submission.studentId],
        transaction,
      );

      return SubmissionResponseDto.fromEntity(savedSubmission);
    });
  }

  async returnSubmission(
    submissionId: string,
    user: LoggedInUser,
  ): Promise<SubmissionResponseDto> {
    const { assignment } = await this.findGradableOrFail(submissionId, user);

    return this.transactionService.run(async (transaction) => {
      const { manager, addEvent } = transaction;
      const submission = await this.lockSubmission(submissionId, manager);
      if (submission.status !== SubmissionStatus.Graded) {
        throw new ConflictException('Only graded work can be returned');
      }

      submission.status = SubmissionStatus.Returned;
      const savedSubmission = await manager.save(submission);
      addEvent({
        name: AppEventName.AssignmentReturned,
        recipients: { userIds: [submission.studentId] },
        details: { itemTitle: assignment.title },
        link: `/assignments/${assignment.id}`,
      });
      await this.completionService.updateStudents(
        assignment.courseId,
        [submission.studentId],
        transaction,
      );

      return SubmissionResponseDto.fromEntity(savedSubmission);
    });
  }

  private async findSubmissionOrFail(
    submissionId: string,
  ): Promise<AssignmentSubmission> {
    const submission = await this.submissionRepository.findOne({
      where: { id: submissionId },
      relations: { assignment: { course: true } },
    });
    if (!submission) {
      throw new NotFoundException('Submission not found');
    }

    return submission;
  }

  private async findVisibleSubmissionOrFail(
    submissionId: string,
    user: LoggedInUser,
  ): Promise<AssignmentSubmission> {
    const submission = await this.findSubmissionOrFail(submissionId);
    if (submission.studentId === user.id) {
      return submission;
    }

    const isDraft = submission.status === SubmissionStatus.Draft;
    if (isDraft || !isCourseStaff(submission.assignment.course, user)) {
      throw new NotFoundException('Submission not found');
    }

    return submission;
  }

  private async findGradableOrFail(
    submissionId: string,
    user: LoggedInUser,
  ): Promise<AssignmentSubmission> {
    const submission = await this.findSubmissionOrFail(submissionId);
    if (!isCourseStaff(submission.assignment.course, user)) {
      throw new ForbiddenException('You can grade only your own courses');
    }
    if (submission.status === SubmissionStatus.Draft) {
      throw new NotFoundException('Submission not found');
    }

    return submission;
  }

  private lockSubmission(
    submissionId: string,
    manager: EntityManager,
  ): Promise<AssignmentSubmission> {
    return manager.findOneOrFail(AssignmentSubmission, {
      where: { id: submissionId },
      lock: { mode: 'pessimistic_write' },
    });
  }
}
