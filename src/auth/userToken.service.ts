import { createHash, randomBytes } from 'node:crypto';
import { BadRequestException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import {
  type EntityManager,
  IsNull,
  LessThan,
  MoreThan,
  Repository,
} from 'typeorm';
import { TransactionService } from '../common/transaction/transaction.service.js';
import { User } from '../user/entity/user.entity.js';
import { UserToken, UserTokenType } from './entity/userToken.entity.js';

const TOKEN_BYTES = 32;
const LIFETIME_MINUTES: Record<UserTokenType, number> = {
  [UserTokenType.PasswordReset]: 30,
  [UserTokenType.EmailVerification]: 24 * 60,
};

@Injectable()
export class UserTokenService {
  constructor(
    @InjectRepository(UserToken)
    private readonly userTokenRepository: Repository<UserToken>,
    private readonly transactionService: TransactionService,
  ) {}

  // Returns the token itself, which is saved nowhere. It is for the email only.
  async createToken(userId: string, type: UserTokenType): Promise<string> {
    const token = randomBytes(TOKEN_BYTES).toString('base64url');
    const lifetimeMs = LIFETIME_MINUTES[type] * 60 * 1000;

    await this.transactionService.run(async ({ manager }) => {
      // Two requests at once wait for each other, so only one token stays valid
      await manager.findOne(User, {
        where: { id: userId },
        lock: { mode: 'pessimistic_write' },
      });
      await manager.delete(UserToken, { userId, type, usedAt: IsNull() });
      await manager.insert(UserToken, {
        userId,
        type,
        tokenHash: this.hashToken(token),
        expiresAt: new Date(Date.now() + lifetimeMs),
      });
    });

    return token;
  }

  // Returns the id of the user the token belongs to
  async consumeToken(
    token: string,
    type: UserTokenType,
    manager: EntityManager,
  ): Promise<string> {
    const tokenHash = this.hashToken(token);
    const now = new Date();
    // One statement checks and marks it, so a token cannot work twice when two
    // requests arrive together
    const { affected } = await manager.update(
      UserToken,
      { tokenHash, type, usedAt: IsNull(), expiresAt: MoreThan(now) },
      { usedAt: now },
    );
    if (!affected) {
      throw new BadRequestException('This link is not valid or has expired');
    }
    const userToken = await manager.findOneByOrFail(UserToken, { tokenHash });

    return userToken.userId;
  }

  async deleteExpiredTokens(): Promise<void> {
    await this.userTokenRepository.delete({ expiresAt: LessThan(new Date()) });
  }

  private hashToken(token: string): string {
    return createHash('sha256').update(token).digest('hex');
  }
}
