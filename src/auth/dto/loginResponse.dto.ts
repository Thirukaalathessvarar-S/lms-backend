import { UserResponseDto } from '../../user/dto/userResponse.dto.js';

export class LoginResponseDto {
  accessToken: string;
  user: UserResponseDto;
}
