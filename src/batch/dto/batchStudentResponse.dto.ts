import { fullName } from '../../common/utils/fullName.js';
import { BatchStudent } from '../entity/batchStudent.entity.js';

export class BatchStudentResponseDto {
  studentId: string;
  studentName: string;

  // Needs the student relation to be loaded
  static fromEntity(batchStudent: BatchStudent): BatchStudentResponseDto {
    return {
      studentId: batchStudent.studentId,
      studentName: fullName(batchStudent.student),
    };
  }
}
