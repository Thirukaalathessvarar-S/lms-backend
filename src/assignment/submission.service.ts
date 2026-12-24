import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { type EntityManager, Repository } from 'typeorm';
import type { LoggedInUser } from '../common/decorators/currentUser.decorator.js';
import { AppEventName } from '../common/event/appEvent.js';
import { TransactionService } from '../common/transaction/transaction.service.js';
import { isUniqueViolation } from '../common/utils/isUniqueViolation.js';
import { UploadRequestDto } from '../storage/dto/uploadRequest.dto.js';
import { UploadResponseDto } from '../storage/dto/uploadResponse.dto.js';
import { type FileRules, StorageService } from '../storage/storage.service.js';
import { AssignmentService } from './assignment.service.js';
import { SaveSubmissionDto } from './dto/saveSubmission.dto.js';
import { SubmissionResponseDto } from './dto/submissionResponse.dto.js';
import { Assignment } from './entity/assignment.entity.js';
import {
  AssignmentSubmission,
  SubmissionStatus,
} from './entity/assignmentSubmission.entity.js';

const EDITABLE_STATUSES = [SubmissionStatus.Draft, SubmissionStatus.Submitted];

// What a student does with their own answer to an assignment
@Injectable()
export class SubmissionService {
  constructor(
    @InjectRepository(AssignmentSubmission)
    private readonly submissionRepository: Repository<AssignmentSubmission>,
    private readonly transactionService: TransactionService,
    private readonly assignmentService: AssignmentService,
    private readonly storageService: StorageService,
  ) {}

  async findMySubmission(
    assignmentId: string,
    user: LoggedInUser,
  ): Promise<SubmissionResponseDto> {
    await this.findOpenAssignmentOrFail(assignmentId, user);
    const submission = await this.submissionRepository.findOneBy({
      assignmentId,
      studentId: user.id,
    });
    if (!submission) {
      throw new NotFoundException('You have not started this assignment');
    }

    return SubmissionResponseDto.forStudent(submission);
  }

  async createUpload(
    assignmentId: string,
    uploadRequest: UploadRequestDto,
    user: LoggedInUser,
  ): Promise<UploadResponseDto> {
    const assignment = await this.findOpenAssignmentOrFail(assignmentId, user);
    this.checkIsBeforeCutOff(assignment);
    if (!assignment.allowsFiles) {
      throw new BadRequestException('This assignment takes no files');
    }

    return this.storageService.createUpload(
      uploadRequest,
      this.fileRules(assignment, user.id),
    );
  }

  // Saves a draft, or changes an answer that was submitted but not graded yet
  async saveSubmission(
    assignmentId: string,
    saveSubmissionDto: SaveSubmissionDto,
    user: LoggedInUser,
  ): Promise<SubmissionResponseDto> {
    const assignment = await this.findOpenAssignmentOrFail(assignmentId, user);
    this.checkIsBeforeCutOff(assignment);
    await this.checkAnswer(assignment, saveSubmissionDto, user.id);

    try {
      return await this.transactionService.run(async ({ manager }) => {
        const submission =
          (await this.lockEditable(assignmentId, user.id, manager)) ??
          manager.create(AssignmentSubmission, {
            assignmentId,
            studentId: user.id,
            status: SubmissionStatus.Draft,
          });

        submission.textAnswer = saveSubmissionDto.textAnswer;
        submission.files = saveSubmissionDto.files;
        if (submission.status === SubmissionStatus.Submitted) {
          this.markSubmitted(submission, assignment);
        }
        const savedSubmission = await manager.save(submission);

        return SubmissionResponseDto.forStudent(savedSubmission);
      });
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new ConflictException('This answer was just saved. Try again');
      }
      throw error;
    }
  }

  async submit(
    assignmentId: string,
    user: LoggedInUser,
  ): Promise<SubmissionResponseDto> {
    const assignment = await this.findOpenAssignmentOrFail(assignmentId, user);
    this.checkIsBeforeCutOff(assignment);

    return this.transactionService.run(async ({ manager, addEvent }) => {
      const submission = await this.lockEditable(
        assignmentId,
        user.id,
        manager,
      );
      if (!submission) {
        throw new ConflictException('Save an answer before you submit');
      }
      if (submission.status === SubmissionStatus.Submitted) {
        throw new ConflictException('This answer is already submitted');
      }

      submission.status = SubmissionStatus.Submitted;
      this.markSubmitted(submission, assignment);
      const savedSubmission = await manager.save(submission);
      addEvent({
        name: AppEventName.AssignmentSubmitted,
        recipients: { userIds: [assignment.course.teacherId] },
        details: { itemTitle: assignment.title },
        link: `/submissions/${submission.id}`,
      });

      return SubmissionResponseDto.forStudent(savedSubmission);
    });
  }

  private async findOpenAssignmentOrFail(
    assignmentId: string,
    user: LoggedInUser,
  ): Promise<Assignment> {
    const assignment =
      await this.assignmentService.findAssignmentOrFail(assignmentId);
    await this.assignmentService.checkIsOpenFor(assignment, user.id);

    return assignment;
  }

  private checkIsBeforeCutOff(assignment: Assignment): void {
    if (assignment.cutOffAt && assignment.cutOffAt < new Date()) {
      throw new ConflictException('The last date for this assignment is over');
    }
  }

  private fileRules(assignment: Assignment, studentId: string): FileRules {
    return {
      folder: `assignments/${assignment.id}/${studentId}`,
      allowedTypes: assignment.allowedFileTypes,
      maxSizeBytes: assignment.maxFileSizeBytes,
    };
  }

  private async checkAnswer(
    assignment: Assignment,
    { textAnswer, files }: SaveSubmissionDto,
    studentId: string,
  ): Promise<void> {
    if (textAnswer && !assignment.allowsText) {
      throw new BadRequestException('This assignment takes no text');
    }
    if (files.length > 0 && !assignment.allowsFiles) {
      throw new BadRequestException('This assignment takes no files');
    }

    const rules = this.fileRules(assignment, studentId);
    await Promise.all(
      files.map((file) => this.storageService.checkUploaded(file, rules)),
    );
  }

  // The lock stops an edit and the grading of the same answer from crossing
  private async lockEditable(
    assignmentId: string,
    studentId: string,
    manager: EntityManager,
  ): Promise<AssignmentSubmission | null> {
    const submission = await manager.findOne(AssignmentSubmission, {
      where: { assignmentId, studentId },
      lock: { mode: 'pessimistic_write' },
    });
    if (submission && !EDITABLE_STATUSES.includes(submission.status)) {
      throw new ConflictException('A graded answer can no longer be changed');
    }

    return submission;
  }

  private markSubmitted(
    submission: AssignmentSubmission,
    assignment: Assignment,
  ): void {
    if (!submission.textAnswer && submission.files.length === 0) {
      throw new BadRequestException('The answer is empty');
    }

    const now = new Date();
    submission.submittedAt = now;
    // Once late, always late
    submission.isLate = submission.isLate || now > assignment.dueAt;
  }
}
