import { Body, Controller, Post } from '@nestjs/common';
import { Role } from '../common/constants/role.js';
import { ResponseMessage } from '../common/decorators/responseMessage.decorator.js';
import { Roles } from '../common/decorators/roles.decorator.js';
import {
  CreateStaffUserDto,
  createStaffUserSchema,
} from './dto/createStaffUser.dto.js';
import { UserResponseDto } from './dto/userResponse.dto.js';
import { UserService } from './user.service.js';

@Controller('users')
export class UserController {
  constructor(private readonly userService: UserService) {}

  @Roles(Role.SuperAdmin)
  @ResponseMessage('user created')
  @Post()
  createStaffUser(
    @Body({ schema: createStaffUserSchema })
    createStaffUserDto: CreateStaffUserDto,
  ): Promise<UserResponseDto> {
    return this.userService.createUser(
      createStaffUserDto,
      createStaffUserDto.role,
    );
  }
}
