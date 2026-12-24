import { Body, Controller, HttpCode, HttpStatus, Post } from '@nestjs/common';
import { Public } from '../common/decorators/public.decorator.js';
import { ResponseMessage } from '../common/decorators/responseMessage.decorator.js';
import {
  LimitPerEmailEachHour,
  LimitPerIpAndEmailEachMinute,
  LimitPerIpEachHour,
  LimitPerIpEachMinute,
} from '../common/rateLimit/rateLimit.decorator.js';
import { UserResponseDto } from '../user/dto/userResponse.dto.js';
import { AuthService } from './auth.service.js';
import { EmailDto, emailSchema } from './dto/email.dto.js';
import { LoginDto, loginSchema } from './dto/login.dto.js';
import { LoginResponseDto } from './dto/loginResponse.dto.js';
import { RegisterDto, registerSchema } from './dto/register.dto.js';
import {
  ResetPasswordDto,
  resetPasswordSchema,
} from './dto/resetPassword.dto.js';
import { VerifyEmailDto, verifyEmailSchema } from './dto/verifyEmail.dto.js';

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Public()
  @LimitPerIpEachHour(50)
  @ResponseMessage('account created')
  @Post('register')
  register(
    @Body({ schema: registerSchema }) registerDto: RegisterDto,
  ): Promise<UserResponseDto> {
    return this.authService.register(registerDto);
  }

  @Public()
  @LimitPerIpEachMinute(50)
  @LimitPerIpAndEmailEachMinute(5)
  @ResponseMessage('logged in')
  @HttpCode(HttpStatus.OK)
  @Post('login')
  login(
    @Body({ schema: loginSchema }) loginDto: LoginDto,
  ): Promise<LoginResponseDto> {
    return this.authService.login(loginDto);
  }

  @Public()
  @LimitPerIpEachHour(50)
  @LimitPerEmailEachHour(3)
  @ResponseMessage('If this email has an account, we sent a link')
  @HttpCode(HttpStatus.OK)
  @Post('forgot-password')
  forgotPassword(@Body({ schema: emailSchema }) emailDto: EmailDto): void {
    this.authService.forgotPassword(emailDto.email);
  }

  @Public()
  @LimitPerIpEachMinute(10)
  @ResponseMessage('password changed')
  @HttpCode(HttpStatus.OK)
  @Post('reset-password')
  resetPassword(
    @Body({ schema: resetPasswordSchema }) resetPasswordDto: ResetPasswordDto,
  ): Promise<void> {
    return this.authService.resetPassword(resetPasswordDto);
  }

  @Public()
  @LimitPerIpEachMinute(10)
  @ResponseMessage('email verified')
  @HttpCode(HttpStatus.OK)
  @Post('verify-email')
  verifyEmail(
    @Body({ schema: verifyEmailSchema }) verifyEmailDto: VerifyEmailDto,
  ): Promise<void> {
    return this.authService.verifyEmail(verifyEmailDto.token);
  }

  @Public()
  @LimitPerIpEachHour(50)
  @LimitPerEmailEachHour(3)
  @ResponseMessage('If this email needs to be verified, we sent a link')
  @HttpCode(HttpStatus.OK)
  @Post('resend-verification')
  resendVerification(@Body({ schema: emailSchema }) emailDto: EmailDto): void {
    this.authService.resendVerification(emailDto.email);
  }
}
