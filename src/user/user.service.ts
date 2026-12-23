import { ConflictException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { hash } from 'bcrypt';
import { Repository } from 'typeorm';
import { Role } from '../common/constants/role.js';
import { isUniqueViolation } from '../common/utils/isUniqueViolation.js';
import { UserResponseDto } from './dto/userResponse.dto.js';
import { User, UserStatus } from './entity/user.entity.js';

const PASSWORD_HASH_ROUNDS = 12;

export type NewAccount = {
  firstName: string;
  lastName: string;
  email: string;
  password: string;
};

@Injectable()
export class UserService {
  constructor(
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
  ) {}

  async createUser(account: NewAccount, role: Role): Promise<UserResponseDto> {
    const passwordHash = await hash(account.password, PASSWORD_HASH_ROUNDS);
    const user = this.userRepository.create({
      firstName: account.firstName,
      lastName: account.lastName,
      email: account.email,
      passwordHash,
      role,
    });
    const savedUser = await this.saveNewUser(user);

    return UserResponseDto.fromEntity(savedUser);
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

  private async saveNewUser(user: User): Promise<User> {
    try {
      return await this.userRepository.save(user);
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new ConflictException('This email is already registered');
      }
      throw error;
    }
  }
}
