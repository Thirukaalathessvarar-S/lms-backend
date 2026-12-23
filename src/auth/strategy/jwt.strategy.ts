import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { Role } from '../../common/constants/role.js';
import type { LoggedInUser } from '../../common/decorators/currentUser.decorator.js';
import { UserService } from '../../user/user.service.js';

export type JwtPayload = {
  sub: string;
  role: Role;
};

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    configService: ConfigService,
    private readonly userService: UserService,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      secretOrKey: configService.getOrThrow<string>('JWT_SECRET'),
    });
  }

  // Reads the user again, so a suspension or a new role counts at once
  // instead of when the token expires.
  async validate(payload: JwtPayload): Promise<LoggedInUser> {
    const user = await this.userService.findActiveUser(payload.sub);
    if (!user) {
      throw new UnauthorizedException('Please log in again');
    }

    return { id: user.id, role: user.role };
  }
}
