import { BadRequestException, ConflictException } from '@nestjs/common';
import type { EntityManager, Repository } from 'typeorm';
import type { AnswerColumns } from './entity/answerColumns.js';
import {
  PenaltyAction,
  PenaltyLog,
  PenaltySource,
} from './entity/penaltyLog.entity.js';
import { PenaltyService } from './penalty.service.js';

function createAnswer(difference: Partial<AnswerColumns> = {}): AnswerColumns {
  return {
    id: 'answer-1',
    points: 2,
    penaltyPoints: null,
    penalisedAt: null,
    suggestedById: 'teacher-1',
    ...difference,
  } as AnswerColumns;
}

function createDecision() {
  const manager = { insert: vi.fn() };
  const decision = {
    source: PenaltySource.Quiz,
    studentId: 'student-1',
    adminId: 'admin-1',
    manager: manager as unknown as EntityManager,
  };

  return { manager, decision };
}

const penaltyService = new PenaltyService({} as Repository<PenaltyLog>);
const penalty = { penaltyPoints: 1, reason: 'Copied' };

describe('PenaltyService', () => {
  it('keeps the marks, saves the penalty and closes the suggestion', async () => {
    const answer = createAnswer();
    const { manager, decision } = createDecision();

    await penaltyService.applyPenalty(answer, penalty, decision);

    expect(answer).toMatchObject({
      points: 2,
      penaltyPoints: 1,
      penalisedById: 'admin-1',
      suggestedById: null,
    });
    expect(manager.insert).toHaveBeenCalledWith(
      PenaltyLog,
      expect.objectContaining({ action: PenaltyAction.Applied }),
    );
  });

  it('refuses a penalty above the marks of the answer', async () => {
    const { decision } = createDecision();
    const tooHigh = { penaltyPoints: 3, reason: 'Copied' };

    await expect(
      penaltyService.applyPenalty(createAnswer(), tooHigh, decision),
    ).rejects.toThrow(BadRequestException);
  });

  it('logs a second penalty on the same answer as a change', async () => {
    const answer = createAnswer({ penalisedAt: new Date() });
    const { manager, decision } = createDecision();

    await penaltyService.applyPenalty(answer, penalty, decision);

    expect(manager.insert).toHaveBeenCalledWith(
      PenaltyLog,
      expect.objectContaining({ action: PenaltyAction.Changed }),
    );
  });

  it('keeps the removed penalty in the history', async () => {
    const answer = createAnswer({
      penaltyPoints: 1,
      penaltyReason: 'Copied',
      penalisedAt: new Date(),
    });
    const { manager, decision } = createDecision();

    await penaltyService.removePenalty(answer, decision);

    expect(answer.penaltyPoints).toBeNull();
    expect(manager.insert).toHaveBeenCalledWith(
      PenaltyLog,
      expect.objectContaining({
        action: PenaltyAction.Removed,
        penaltyPoints: 1,
        reason: 'Copied',
      }),
    );
  });

  it('cannot remove a penalty that is not there', async () => {
    const { decision } = createDecision();

    await expect(
      penaltyService.removePenalty(createAnswer(), decision),
    ).rejects.toThrow(ConflictException);
  });
});
