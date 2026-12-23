import { Body, Controller, HttpCode, HttpStatus, Post } from '@nestjs/common';
import { Public } from '../common/decorators/public.decorator.js';
import { ResponseMessage } from '../common/decorators/responseMessage.decorator.js';
import { UserResponseDto } from '../user/dto/userResponse.dto.js';
import { AuthService } from './auth.service.js';
import { LoginDto, loginSchema } from './dto/login.dto.js';
import { LoginResponseDto } from './dto/loginResponse.dto.js';
import { RegisterDto, registerSchema } from './dto/register.dto.js';

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Public()
  @ResponseMessage('account created')
  @Post('register')
  register(
    @Body({ schema: registerSchema }) registerDto: RegisterDto,
  ): Promise<UserResponseDto> {
    return this.authService.register(registerDto);
  }

  @Public()
  @ResponseMessage('logged in')
  @HttpCode(HttpStatus.OK)
  @Post('login')
  login(
    @Body({ schema: loginSchema }) loginDto: LoginDto,
  ): Promise<LoginResponseDto> {
    return this.authService.login(loginDto);
  }
}
