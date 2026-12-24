import { fullName } from '../../common/utils/fullName.js';
import { User } from '../../user/entity/user.entity.js';

// Anyone can read this, so it holds no email, role or status
export class PublicTeacherSummaryDto {
  id: string;
  name: string;
  avatarUrl: string | null;

  static fromEntity(teacher: User): PublicTeacherSummaryDto {
    return {
      id: teacher.id,
      name: fullName(teacher),
      avatarUrl: teacher.avatarUrl,
    };
  }
}
