import {
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { compare } from 'bcrypt';
import { Role } from '../common/constants/role.js';
import { UserResponseDto } from '../user/dto/userResponse.dto.js';
import { User, UserStatus } from '../user/entity/user.entity.js';
import { UserService } from '../user/user.service.js';
import { LoginDto } from './dto/login.dto.js';
import { LoginResponseDto } from './dto/loginResponse.dto.js';
import { RegisterDto } from './dto/register.dto.js';
import type { JwtPayload } from './strategy/jwt.strategy.js';

@Injectable()
export class AuthService {
  constructor(
    private readonly userService: UserService,
    private readonly jwtService: JwtService,
  ) {}

  register(registerDto: RegisterDto): Promise<UserResponseDto> {
    return this.userService.createUser(registerDto, Role.Student);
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

  private async findUserByCredentialsOrFail(loginDto: LoginDto): Promise<User> {
    const user = await this.userService.findUserWithPasswordHash(
      loginDto.email,
    );
    if (!user) {
      throw new UnauthorizedException('Wrong email or password');
    }

    const isPasswordCorrect = await compare(
      loginDto.password,
      user.passwordHash,
    );
    if (!isPasswordCorrect) {
      throw new UnauthorizedException('Wrong email or password');
    }

    return user;
  }
}
