import { fullName } from '../../common/utils/fullName.js';
import { PenaltyAction, PenaltyLog } from '../entity/penaltyLog.entity.js';

export class PenaltyLogResponseDto {
  id: string;
  action: PenaltyAction;
  penaltyPoints: number | null;
  reason: string | null;
  changedByName: string;
  createdAt: Date;

  // Needs the changedBy relation to be loaded
  static fromEntity(penaltyLog: PenaltyLog): PenaltyLogResponseDto {
    return {
      id: penaltyLog.id,
      action: penaltyLog.action,
      penaltyPoints: penaltyLog.penaltyPoints,
      reason: penaltyLog.reason,
      changedByName: fullName(penaltyLog.changedBy),
      createdAt: penaltyLog.createdAt,
    };
  }
}
