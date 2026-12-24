import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { TypeOrmModule } from '@nestjs/typeorm';
import { NotificationModule } from '../notification/notification.module.js';
import { UserModule } from '../user/user.module.js';
import { AccountEmailService } from './accountEmail.service.js';
import { AuthController } from './auth.controller.js';
import { AuthService } from './auth.service.js';
import { UserToken } from './entity/userToken.entity.js';
import { JwtStrategy } from './strategy/jwt.strategy.js';
import { UserTokenService } from './userToken.service.js';

@Module({
  imports: [
    TypeOrmModule.forFeature([UserToken]),
    UserModule,
    NotificationModule,
    PassportModule,
    JwtModule.registerAsync({
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => ({
        secret: configService.getOrThrow<string>('JWT_SECRET'),
        signOptions: {
          expiresIn: Number(
            configService.getOrThrow<string>('JWT_EXPIRES_IN_SECONDS'),
          ),
        },
      }),
    }),
  ],
  controllers: [AuthController],
  providers: [AuthService, AccountEmailService, UserTokenService, JwtStrategy],
  exports: [UserTokenService],
})
export class AuthModule {}
