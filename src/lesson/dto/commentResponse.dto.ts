import { Role } from '../../common/constants/role.js';
import { LessonComment } from '../entity/lessonComment.entity.js';

export class CommentResponseDto {
  id: string;
  lessonId: string;
  parentId: string | null;
  authorId: string;
  authorName: string;
  authorRole: Role;
  body: string;
  isEdited: boolean;
  isApproved: boolean;
  likesCount: number;
  createdAt: Date;

  // Needs the author relation to be loaded
  static fromEntity(comment: LessonComment): CommentResponseDto {
    return {
      id: comment.id,
      lessonId: comment.lessonId,
      parentId: comment.parentId,
      authorId: comment.authorId,
      authorName: `${comment.author.firstName} ${comment.author.lastName}`,
      authorRole: comment.authorRole,
      body: comment.body,
      isEdited: comment.isEdited,
      isApproved: comment.isApproved,
      likesCount: comment.likesCount,
      createdAt: comment.createdAt,
    };
  }
}
