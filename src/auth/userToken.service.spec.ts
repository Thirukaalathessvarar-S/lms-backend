import { createHash } from 'node:crypto';
import { BadRequestException } from '@nestjs/common';
import type { Repository } from 'typeorm';
import { createTestTransaction } from '../common/transaction/createTestTransaction.js';
import { type UserToken, UserTokenType } from './entity/userToken.entity.js';
import { UserTokenService } from './userToken.service.js';

const { PasswordReset, EmailVerification } = UserTokenType;

function createServiceWith(affected: number) {
  const manager = {
    findOne: vi.fn(),
    delete: vi.fn(),
    insert: vi.fn(),
    update: vi.fn().mockResolvedValue({ affected }),
    findOneByOrFail: vi.fn().mockResolvedValue({ userId: 'user-1' }),
  };
  const { transaction, transactionService } = createTestTransaction(manager);
  const userTokenService = new UserTokenService(
    {} as unknown as Repository<UserToken>,
    transactionService,
  );

  return { userTokenService, manager, transaction };
}

describe('UserTokenService', () => {
  it('saves only the hash of a token of 32 random bytes', async () => {
    const { userTokenService, manager } = createServiceWith(1);

    const token = await userTokenService.createToken('user-1', PasswordReset);

    const [, savedToken] = manager.insert.mock.calls[0];
    const hash = createHash('sha256').update(token).digest('hex');
    expect(Buffer.from(token, 'base64url')).toHaveLength(32);
    expect(savedToken.tokenHash).toBe(hash);
    expect(JSON.stringify(savedToken)).not.toContain(token);
  });

  it.each([
    [PasswordReset, 30],
    [EmailVerification, 24 * 60],
  ])('lets a %s token live %i minutes', async (type, minutes) => {
    const { userTokenService, manager } = createServiceWith(1);
    const createdAt = Date.now();

    await userTokenService.createToken('user-1', type);

    const [, savedToken] = manager.insert.mock.calls[0];
    const lifetimeMinutes = (savedToken.expiresAt - createdAt) / 60_000;
    expect(lifetimeMinutes).toBeCloseTo(minutes, 0);
  });

  it('cancels the older unused tokens of the same type', async () => {
    const { userTokenService, manager } = createServiceWith(1);

    await userTokenService.createToken('user-1', PasswordReset);

    expect(manager.delete).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ userId: 'user-1', type: PasswordReset }),
    );
  });

  it('refuses a token that is used, expired or unknown', async () => {
    const { userTokenService, transaction } = createServiceWith(0);

    await expect(
      userTokenService.consumeToken(
        'token',
        PasswordReset,
        transaction.manager,
      ),
    ).rejects.toThrow(BadRequestException);
  });
});
