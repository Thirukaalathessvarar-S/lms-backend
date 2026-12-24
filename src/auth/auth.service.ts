import {
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { compare } from 'bcrypt';
import { Role } from '../common/constants/role.js';
import { TransactionService } from '../common/transaction/transaction.service.js';
import { UserResponseDto } from '../user/dto/userResponse.dto.js';
import { User, UserStatus } from '../user/entity/user.entity.js';
import { UserService } from '../user/user.service.js';
import { AccountEmailService } from './accountEmail.service.js';
import { LoginDto } from './dto/login.dto.js';
import { LoginResponseDto } from './dto/loginResponse.dto.js';
import { RegisterDto } from './dto/register.dto.js';
import { ResetPasswordDto } from './dto/resetPassword.dto.js';
import { UserTokenType } from './entity/userToken.entity.js';
import type { JwtPayload } from './strategy/jwt.strategy.js';
import { UserTokenService } from './userToken.service.js';

// No password matches it. Comparing with it makes the login for an unknown
// email take as long as for a known one.
const DUMMY_PASSWORD_HASH =
  '$2b$12$f6bSEq1HIu7F8043CFfR8eWY2UjKzPbO8fFNjCdnp8YA9eahwD1NK';

@Injectable()
export class AuthService {
  constructor(
    private readonly userService: UserService,
    private readonly jwtService: JwtService,
    private readonly accountEmailService: AccountEmailService,
    private readonly userTokenService: UserTokenService,
    private readonly transactionService: TransactionService,
  ) {}

  async register(registerDto: RegisterDto): Promise<UserResponseDto> {
    const user = await this.userService.createUser(registerDto, Role.Student);
    void this.accountEmailService.sendVerificationLink(user.email);

    return user;
  }

  async login(loginDto: LoginDto): Promise<LoginResponseDto> {
    const user = await this.findUserByCredentialsOrFail(loginDto);
    if (user.status === UserStatus.Suspended) {
      throw new ForbiddenException('This account is suspended');
    }

    const payload: JwtPayload = { sub: user.id, role: user.role };
    const accessToken = await this.jwtService.signAsync(payload);
    await this.userService.recordLogin(user.id);

    return { accessToken, user: UserResponseDto.fromEntity(user) };
  }

  forgotPassword(email: string): void {
    void this.accountEmailService.sendPasswordResetLink(email);
  }

  resendVerification(email: string): void {
    void this.accountEmailService.sendVerificationLink(email);
  }

  async resetPassword(resetPasswordDto: ResetPasswordDto): Promise<void> {
    await this.transactionService.run(async (transaction) => {
      const userId = await this.userTokenService.consumeToken(
        resetPasswordDto.token,
        UserTokenType.PasswordReset,
        transaction.manager,
      );
      await this.userService.saveNewPassword(
        userId,
        resetPasswordDto.newPassword,
        transaction,
      );
    });
  }

  async verifyEmail(token: string): Promise<void> {
    await this.transactionService.run(async ({ manager }) => {
      const userId = await this.userTokenService.consumeToken(
        token,
        UserTokenType.EmailVerification,
        manager,
      );
      await manager.update(User, userId, { isEmailVerified: true });
    });
  }

  private async findUserByCredentialsOrFail(loginDto: LoginDto): Promise<User> {
    const user = await this.userService.findUserWithPasswordHash(
      loginDto.email,
    );
    const isPasswordCorrect = await compare(
      loginDto.password,
      user?.passwordHash ?? DUMMY_PASSWORD_HASH,
    );
    if (!user || !isPasswordCorrect) {
      throw new UnauthorizedException('Wrong email or password');
    }

    return user;
  }
}
