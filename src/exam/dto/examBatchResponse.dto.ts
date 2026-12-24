import { ExamBatch } from '../entity/examBatch.entity.js';

export class ExamBatchResponseDto {
  examId: string;
  batchId: string;
  batchName: string;
  opensAt: Date;
  closesAt: Date;

  // Needs the batch relation to be loaded
  static fromEntity(examBatch: ExamBatch): ExamBatchResponseDto {
    return {
      examId: examBatch.examId,
      batchId: examBatch.batchId,
      batchName: examBatch.batch.name,
      opensAt: examBatch.opensAt,
      closesAt: examBatch.closesAt,
    };
  }
}
