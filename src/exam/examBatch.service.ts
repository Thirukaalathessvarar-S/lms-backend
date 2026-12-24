import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, Repository } from 'typeorm';
import { BatchService } from '../batch/batch.service.js';
import type { LoggedInUser } from '../common/decorators/currentUser.decorator.js';
import { AppEventName } from '../common/event/appEvent.js';
import { TransactionService } from '../common/transaction/transaction.service.js';
import { ExamBatchDto } from './dto/examBatch.dto.js';
import { ExamBatchResponseDto } from './dto/examBatchResponse.dto.js';
import { ExamMode } from './entity/exam.entity.js';
import { ExamBatch } from './entity/examBatch.entity.js';
import { ExamService } from './exam.service.js';

// The time at which each batch writes the exam
@Injectable()
export class ExamBatchService {
  constructor(
    @InjectRepository(ExamBatch)
    private readonly examBatchRepository: Repository<ExamBatch>,
    private readonly transactionService: TransactionService,
    private readonly examService: ExamService,
    private readonly batchService: BatchService,
  ) {}

  async findExamBatches(
    examId: string,
    user: LoggedInUser,
  ): Promise<ExamBatchResponseDto[]> {
    await this.examService.findStaffExamOrFail(
      examId,
      user,
      this.examBatchRepository.manager,
    );
    // A course has a limited number of batches, so this list needs no pages
    const examBatches = await this.examBatchRepository.find({
      where: { examId, batch: { deletedAt: IsNull() } },
      relations: { batch: true },
      order: { opensAt: 'ASC', id: 'ASC' },
    });

    return examBatches.map((examBatch) =>
      ExamBatchResponseDto.fromEntity(examBatch),
    );
  }

  async setBatchTime(
    ids: { examId: string; batchId: string },
    examBatchDto: ExamBatchDto,
    user: LoggedInUser,
  ): Promise<ExamBatchResponseDto> {
    const { examId, batchId } = ids;
    const batch = await this.batchService.findEditableBatchOrFail(
      batchId,
      user,
    );
    const exam = await this.examService.findExamOrFail(examId);
    if (exam.courseId !== batch.courseId) {
      throw new BadRequestException('This batch belongs to another course');
    }
    if (exam.mode !== ExamMode.Batch) {
      throw new ConflictException('A self-paced exam has no batch times');
    }

    const { opensAt, closesAt } = examBatchDto;
    await this.transactionService.run(async ({ manager, addEvent }) => {
      await manager.upsert(ExamBatch, { examId, batchId, opensAt, closesAt }, [
        'examId',
        'batchId',
      ]);
      if (exam.isPublished) {
        addEvent({
          name: AppEventName.BatchTimeChanged,
          recipients: { studentsOfBatchId: batchId },
          details: { itemTitle: exam.title, time: opensAt },
          link: `/exams/${examId}`,
        });
      }
    });

    return { examId, batchId, batchName: batch.name, opensAt, closesAt };
  }

  async removeBatchTime(
    examId: string,
    batchId: string,
    user: LoggedInUser,
  ): Promise<void> {
    await this.batchService.findEditableBatchOrFail(batchId, user);

    const removed = await this.examBatchRepository.delete({ examId, batchId });
    if (!removed.affected) {
      throw new NotFoundException('This batch was not chosen for the exam');
    }
  }
}
