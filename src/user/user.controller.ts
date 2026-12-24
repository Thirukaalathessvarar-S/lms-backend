import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { Role } from '../common/constants/role.js';
import {
  CurrentUser,
  type LoggedInUser,
} from '../common/decorators/currentUser.decorator.js';
import { ResponseMessage } from '../common/decorators/responseMessage.decorator.js';
import { Roles } from '../common/decorators/roles.decorator.js';
import { PageQueryDto, pageQuerySchema } from '../common/dto/pageQuery.dto.js';
import { idSchema } from '../common/schema/idSchema.js';
import type { PagedResult } from '../common/utils/pagedResult.js';
import {
  ChangePasswordDto,
  changePasswordSchema,
} from './dto/changePassword.dto.js';
import {
  CreateStaffUserDto,
  createStaffUserSchema,
} from './dto/createStaffUser.dto.js';
import {
  UpdateProfileDto,
  updateProfileSchema,
} from './dto/updateProfile.dto.js';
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

  @Roles(Role.Admin)
  @Get()
  findUsers(
    @Query({ schema: pageQuerySchema }) pageQuery: PageQueryDto,
  ): Promise<PagedResult<UserResponseDto>> {
    return this.userService.findUsers(pageQuery);
  }

  @Get('me')
  findMyProfile(@CurrentUser() user: LoggedInUser): Promise<UserResponseDto> {
    return this.userService.findUser(user.id);
  }

  @ResponseMessage('profile updated')
  @Patch('me')
  updateProfile(
    @Body({ schema: updateProfileSchema }) updateProfileDto: UpdateProfileDto,
    @CurrentUser() user: LoggedInUser,
  ): Promise<UserResponseDto> {
    return this.userService.updateProfile(user.id, updateProfileDto);
  }

  @ResponseMessage('password changed')
  @HttpCode(HttpStatus.OK)
  @Post('me/change-password')
  changePassword(
    @Body({ schema: changePasswordSchema })
    changePasswordDto: ChangePasswordDto,
    @CurrentUser() user: LoggedInUser,
  ): Promise<void> {
    return this.userService.changePassword(user.id, changePasswordDto);
  }

  @Roles(Role.Admin)
  @Get(':userId')
  findUser(
    @Param('userId', { schema: idSchema }) userId: string,
  ): Promise<UserResponseDto> {
    return this.userService.findUser(userId);
  }

  @Roles(Role.Admin)
  @ResponseMessage('user suspended')
  @Patch(':userId/suspend')
  suspendUser(
    @Param('userId', { schema: idSchema }) userId: string,
    @CurrentUser() user: LoggedInUser,
  ): Promise<UserResponseDto> {
    return this.userService.suspendUser(userId, user);
  }

  @Roles(Role.Admin)
  @ResponseMessage('user reactivated')
  @Patch(':userId/reactivate')
  reactivateUser(
    @Param('userId', { schema: idSchema }) userId: string,
    @CurrentUser() user: LoggedInUser,
  ): Promise<UserResponseDto> {
    return this.userService.reactivateUser(userId, user);
  }
}
