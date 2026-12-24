import { Batch } from '../entity/batch.entity.js';

export class BatchResponseDto {
  id: string;
  courseId: string;
  name: string;
  createdAt: Date;

  static fromEntity(batch: Batch): BatchResponseDto {
    return {
      id: batch.id,
      courseId: batch.courseId,
      name: batch.name,
      createdAt: batch.createdAt,
    };
  }
}
