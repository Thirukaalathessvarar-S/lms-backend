import { fullName } from '../../common/utils/fullName.js';
import { User } from '../../user/entity/user.entity.js';
import { PublicCourseDto } from './publicCourse.dto.js';

export class PublicTeacherDto {
  id: string;
  name: string;
  avatarUrl: string | null;
  courses: PublicCourseDto[];

  static fromEntity(
    teacher: User,
    courses: PublicCourseDto[],
  ): PublicTeacherDto {
    return {
      id: teacher.id,
      name: fullName(teacher),
      avatarUrl: teacher.avatarUrl,
      courses,
    };
  }
}
