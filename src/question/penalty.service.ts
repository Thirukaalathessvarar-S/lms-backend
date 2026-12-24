import {
  BadRequestException,
  ConflictException,
  Injectable,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { type EntityManager, Repository } from 'typeorm';
import { PenaltyDto } from './dto/penalty.dto.js';
import { PenaltyLogResponseDto } from './dto/penaltyLogResponse.dto.js';
import type { AnswerColumns } from './entity/answerColumns.js';
import {
  PenaltyAction,
  PenaltyLog,
  type PenaltySource,
} from './entity/penaltyLog.entity.js';

const MAX_LOGS = 100;

export type PenaltyDecision = {
  source: PenaltySource;
  studentId: string;
  adminId: string;
  manager: EntityManager;
};

// Changes the penalty fields of an answer and keeps the history. The caller
// saves the answer and works out the new score.
@Injectable()
export class PenaltyService {
  constructor(
    @InjectRepository(PenaltyLog)
    private readonly penaltyLogRepository: Repository<PenaltyLog>,
  ) {}

  async findPenaltyLogs(
    source: PenaltySource,
    answerId: string,
  ): Promise<PenaltyLogResponseDto[]> {
    const penaltyLogs = await this.penaltyLogRepository.find({
      where: { source, answerId },
      relations: { changedBy: true },
      order: { createdAt: 'DESC', id: 'ASC' },
      take: MAX_LOGS,
    });

    return penaltyLogs.map((penaltyLog) =>
      PenaltyLogResponseDto.fromEntity(penaltyLog),
    );
  }

  suggestPenalty(
    answer: AnswerColumns,
    penaltyDto: PenaltyDto,
    teacherId: string,
  ): void {
    this.checkPoints(answer, penaltyDto);

    answer.suggestedPenaltyPoints = penaltyDto.penaltyPoints;
    answer.suggestedReason = penaltyDto.reason;
    answer.suggestedById = teacherId;
  }

  clearSuggestion(answer: AnswerColumns): void {
    answer.suggestedPenaltyPoints = null;
    answer.suggestedReason = null;
    answer.suggestedById = null;
  }

  async applyPenalty(
    answer: AnswerColumns,
    penaltyDto: PenaltyDto,
    decision: PenaltyDecision,
  ): Promise<void> {
    this.checkPoints(answer, penaltyDto);
    const action =
      answer.penalisedAt === null
        ? PenaltyAction.Applied
        : PenaltyAction.Changed;

    answer.penaltyPoints = penaltyDto.penaltyPoints;
    answer.penaltyReason = penaltyDto.reason;
    answer.penalisedById = decision.adminId;
    answer.penalisedAt = new Date();
    this.clearSuggestion(answer);
    await this.saveLog(answer, action, decision);
  }

  async removePenalty(
    answer: AnswerColumns,
    decision: PenaltyDecision,
  ): Promise<void> {
    if (answer.penalisedAt === null) {
      throw new ConflictException('This answer has no penalty');
    }

    await this.saveLog(answer, PenaltyAction.Removed, decision);
    answer.penaltyPoints = null;
    answer.penaltyReason = null;
    answer.penalisedById = null;
    answer.penalisedAt = null;
  }

  private checkPoints(answer: AnswerColumns, penaltyDto: PenaltyDto): void {
    if (answer.points === null) {
      throw new ConflictException('This answer has no marks yet');
    }
    if (penaltyDto.penaltyPoints > answer.points) {
      throw new BadRequestException(
        `This answer has only ${answer.points} marks to take away`,
      );
    }
  }

  private async saveLog(
    answer: AnswerColumns,
    action: PenaltyAction,
    decision: PenaltyDecision,
  ): Promise<void> {
    await decision.manager.insert(PenaltyLog, {
      source: decision.source,
      answerId: answer.id,
      studentId: decision.studentId,
      action,
      penaltyPoints: answer.penaltyPoints,
      reason: answer.penaltyReason,
      changedById: decision.adminId,
    });
  }
}
