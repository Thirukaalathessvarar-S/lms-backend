import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { compare, hash } from 'bcrypt';
import { Repository } from 'typeorm';
import { Role } from '../common/constants/role.js';
import type { LoggedInUser } from '../common/decorators/currentUser.decorator.js';
import { PageQueryDto } from '../common/dto/pageQuery.dto.js';
import { AppEventName } from '../common/event/appEvent.js';
import {
  type Transaction,
  TransactionService,
} from '../common/transaction/transaction.service.js';
import { hasMinimumRole } from '../common/utils/hasMinimumRole.js';
import { isUniqueViolation } from '../common/utils/isUniqueViolation.js';
import { PagedResult } from '../common/utils/pagedResult.js';
import { ChangePasswordDto } from './dto/changePassword.dto.js';
import { UpdateProfileDto } from './dto/updateProfile.dto.js';
import { UserResponseDto } from './dto/userResponse.dto.js';
import { User, UserStatus } from './entity/user.entity.js';

const PASSWORD_HASH_ROUNDS = 12;

export type NewAccount = {
  firstName: string;
  lastName: string;
  email: string;
  password: string;
};

type UserChanges = Pick<User, 'id'> &
  Partial<Pick<User, 'status' | 'passwordHash' | 'passwordChangedAt'>>;

@Injectable()
export class UserService {
  constructor(
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
    private readonly transactionService: TransactionService,
  ) {}

  async createUser(account: NewAccount, role: Role): Promise<UserResponseDto> {
    const passwordHash = await hash(account.password, PASSWORD_HASH_ROUNDS);
    const user = this.userRepository.create({
      firstName: account.firstName,
      lastName: account.lastName,
      email: account.email,
      passwordHash,
      role,
      // The super admin who makes a staff account already knows the person
      isEmailVerified: role !== Role.Student,
    });
    const eventName =
      role === Role.Student
        ? AppEventName.UserRegistered
        : AppEventName.StaffCreated;
    const savedUser = await this.saveNewUser(user, eventName);

    return UserResponseDto.fromEntity(savedUser);
  }

  async findUsers(
    pageQuery: PageQueryDto,
  ): Promise<PagedResult<UserResponseDto>> {
    const [users, total] = await this.userRepository.findAndCount({
      order: { createdAt: 'DESC', id: 'ASC' },
      skip: pageQuery.skip,
      take: pageQuery.limit,
    });
    const userResponses = users.map((user) => UserResponseDto.fromEntity(user));

    return new PagedResult(userResponses, total, pageQuery.skip);
  }

  async findUser(userId: string): Promise<UserResponseDto> {
    const user = await this.findUserOrFail(userId);

    return UserResponseDto.fromEntity(user);
  }

  async updateProfile(
    userId: string,
    updateProfileDto: UpdateProfileDto,
  ): Promise<UserResponseDto> {
    const user = await this.findUserOrFail(userId);

    const { avatarUrl } = updateProfileDto;
    user.firstName = updateProfileDto.firstName ?? user.firstName;
    user.lastName = updateProfileDto.lastName ?? user.lastName;
    // Null is a real value here: it removes the avatar
    user.avatarUrl = avatarUrl === undefined ? user.avatarUrl : avatarUrl;
    const savedUser = await this.userRepository.save(user);

    return UserResponseDto.fromEntity(savedUser);
  }

  async changePassword(
    userId: string,
    changePasswordDto: ChangePasswordDto,
  ): Promise<void> {
    const { passwordHash: currentHash } =
      await this.userRepository.findOneOrFail({
        select: { id: true, passwordHash: true },
        where: { id: userId },
      });
    const isPasswordCorrect = await compare(
      changePasswordDto.currentPassword,
      currentHash,
    );
    if (!isPasswordCorrect) {
      throw new BadRequestException('The current password is wrong');
    }

    await this.transactionService.run((transaction) =>
      this.saveNewPassword(userId, changePasswordDto.newPassword, transaction),
    );
  }

  // Also ends every login from before the change
  async saveNewPassword(
    userId: string,
    newPassword: string,
    transaction: Transaction,
  ): Promise<void> {
    const passwordHash = await hash(newPassword, PASSWORD_HASH_ROUNDS);

    await this.saveAndTellUser(
      { id: userId, passwordHash, passwordChangedAt: new Date() },
      AppEventName.UserPasswordChanged,
      transaction,
    );
  }

  async suspendUser(
    userId: string,
    admin: LoggedInUser,
  ): Promise<UserResponseDto> {
    await this.checkHasLowerRole(userId, admin);
    await this.saveStatus(
      userId,
      UserStatus.Suspended,
      AppEventName.UserSuspended,
    );

    return this.findUser(userId);
  }

  async reactivateUser(
    userId: string,
    admin: LoggedInUser,
  ): Promise<UserResponseDto> {
    await this.checkHasLowerRole(userId, admin);
    await this.saveStatus(
      userId,
      UserStatus.Active,
      AppEventName.UserReactivated,
    );

    return this.findUser(userId);
  }

  async checkEmailIsVerified(userId: string): Promise<void> {
    const user = await this.findUserOrFail(userId);
    if (!user.isEmailVerified) {
      throw new ForbiddenException('Verify your email first');
    }
  }

  findUserByEmail(email: string): Promise<User | null> {
    return this.userRepository.findOneBy({ email });
  }

  findUserWithPasswordHash(email: string): Promise<User | null> {
    return this.userRepository
      .createQueryBuilder('user')
      .addSelect('user.passwordHash')
      .where('user.email = :email', { email })
      .getOne();
  }

  findActiveUser(userId: string): Promise<User | null> {
    return this.userRepository.findOneBy({
      id: userId,
      status: UserStatus.Active,
    });
  }

  async recordLogin(userId: string): Promise<void> {
    await this.userRepository.update(userId, { lastLoginAt: new Date() });
  }

  private async saveNewUser(
    user: User,
    eventName: AppEventName,
  ): Promise<User> {
    try {
      return await this.transactionService.run(
        async ({ manager, addEvent }) => {
          const savedUser = await manager.save(user);
          addEvent({
            name: eventName,
            recipients: { userIds: [savedUser.id] },
            details: { personName: savedUser.firstName },
            link: '/',
          });

          return savedUser;
        },
      );
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new ConflictException('This email is already registered');
      }
      throw error;
    }
  }

  private async findUserOrFail(userId: string): Promise<User> {
    const user = await this.userRepository.findOneBy({ id: userId });
    if (!user) {
      throw new NotFoundException('User not found');
    }

    return user;
  }

  private saveStatus(
    userId: string,
    status: UserStatus,
    eventName: AppEventName,
  ): Promise<void> {
    return this.transactionService.run((transaction) =>
      this.saveAndTellUser({ id: userId, status }, eventName, transaction),
    );
  }

  private async saveAndTellUser(
    changes: UserChanges,
    eventName: AppEventName,
    { manager, addEvent }: Transaction,
  ): Promise<void> {
    await manager.update(User, changes.id, changes);
    addEvent({
      name: eventName,
      recipients: { userIds: [changes.id] },
      details: {},
      link: '/profile',
    });
  }

  private async checkHasLowerRole(
    userId: string,
    admin: LoggedInUser,
  ): Promise<void> {
    const user = await this.findUserOrFail(userId);
    if (hasMinimumRole(user.role, admin.role)) {
      throw new ForbiddenException(
        'You can change only users with a lower role than yours',
      );
    }
  }
}
