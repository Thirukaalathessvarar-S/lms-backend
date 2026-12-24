import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import {
  EntityManager,
  type FindOptionsOrder,
  type FindOptionsWhere,
  In,
  IsNull,
  Not,
  Repository,
} from 'typeorm';
import { Role } from '../common/constants/role.js';
import type { LoggedInUser } from '../common/decorators/currentUser.decorator.js';
import { PageQueryDto } from '../common/dto/pageQuery.dto.js';
import { type AppEvent, AppEventName } from '../common/event/appEvent.js';
import { TransactionService } from '../common/transaction/transaction.service.js';
import { PagedResult } from '../common/utils/pagedResult.js';
import { CommentResponseDto } from './dto/commentResponse.dto.js';
import { CreateCommentDto } from './dto/createComment.dto.js';
import { LikeResponseDto } from './dto/likeResponse.dto.js';
import { Lesson } from './entity/lesson.entity.js';
import { LessonComment } from './entity/lessonComment.entity.js';
import { LessonCommentReaction } from './entity/lessonCommentReaction.entity.js';
import { LessonAccessService } from './lessonAccess.service.js';

// A thread is a top comment with its replies. The whole thread is live or
// hidden together, so the top comment decides who can see the replies.
type CommentAccess = {
  comment: LessonComment;
  topComment: LessonComment;
  lesson: Lesson;
  isStaff: boolean;
};

@Injectable()
export class LessonCommentService {
  constructor(
    @InjectRepository(LessonComment)
    private readonly commentRepository: Repository<LessonComment>,
    private readonly transactionService: TransactionService,
    private readonly lessonAccessService: LessonAccessService,
  ) {}

  async findTopComments(
    lessonId: string,
    pageQuery: PageQueryDto,
    user: LoggedInUser,
  ): Promise<PagedResult<CommentResponseDto>> {
    const { isStaff } = await this.lessonAccessService.findOpenLessonOrFail(
      lessonId,
      user,
    );
    const topComments = { lessonId, parentId: IsNull() };
    const visibleToStudent = [
      { ...topComments, isApproved: true },
      { ...topComments, authorId: user.id },
    ];

    return this.findCommentPage(
      isStaff ? topComments : visibleToStudent,
      pageQuery,
      { createdAt: 'DESC', id: 'ASC' },
    );
  }

  async findReplies(
    commentId: string,
    pageQuery: PageQueryDto,
    user: LoggedInUser,
  ): Promise<PagedResult<CommentResponseDto>> {
    const { topComment } = await this.findVisibleCommentOrFail(commentId, user);

    return this.findCommentPage({ parentId: topComment.id }, pageQuery, {
      createdAt: 'ASC',
      id: 'ASC',
    });
  }

  async createComment(
    lessonId: string,
    createCommentDto: CreateCommentDto,
    user: LoggedInUser,
  ): Promise<CommentResponseDto> {
    if (createCommentDto.parentId) {
      return this.createReply(
        lessonId,
        createCommentDto.parentId,
        createCommentDto.body,
        user,
      );
    }

    const { lesson, isStaff } =
      await this.lessonAccessService.findOpenLessonOrFail(lessonId, user);
    const comment = this.commentRepository.create({
      lessonId,
      authorId: user.id,
      body: createCommentDto.body,
      authorRole: this.findAuthorRole(isStaff, user),
      isApproved: isStaff,
    });
    const commentId = await this.transactionService.run(
      async ({ manager, addEvent }) => {
        const savedComment = await manager.save(comment);
        if (!isStaff) {
          addEvent(
            this.createEvent(AppEventName.CommentAsked, lesson, [
              lesson.course.teacherId,
            ]),
          );
        }

        return savedComment.id;
      },
    );

    return this.findCommentResponse(commentId);
  }

  async updateComment(
    commentId: string,
    body: string,
    user: LoggedInUser,
  ): Promise<CommentResponseDto> {
    const { comment } = await this.findVisibleCommentOrFail(commentId, user);
    if (comment.authorId !== user.id) {
      throw new ForbiddenException('You can edit only your own comments');
    }

    await this.transactionService.run(async ({ manager }) => {
      await this.lockThreadOrFail(comment.parentId ?? comment.id, manager);
      await manager.update(LessonComment, comment.id, { body, isEdited: true });
      if (this.isDoubt(comment)) {
        await this.setThreadApproval(comment.id, false, manager);
      }
    });

    return this.findCommentResponse(comment.id);
  }

  async removeComment(commentId: string, user: LoggedInUser): Promise<void> {
    const { comment, topComment, lesson, isStaff } =
      await this.findVisibleCommentOrFail(commentId, user);
    if (comment.authorId !== user.id && !isStaff) {
      throw new ForbiddenException('You can delete only your own comments');
    }

    await this.transactionService.run(async ({ manager, addEvent }) => {
      await this.lockThreadOrFail(topComment.id, manager);
      await this.removeWithReplies(comment.id, manager);
      if (comment.authorId !== user.id) {
        addEvent(
          this.createEvent(AppEventName.CommentRemoved, lesson, [
            comment.authorId,
          ]),
        );
      }
      if (comment.parentId && this.isDoubt(topComment)) {
        await this.hideThreadWithoutStaffReply(topComment.id, manager);
      }
    });
  }

  async toggleLike(
    commentId: string,
    user: LoggedInUser,
  ): Promise<LikeResponseDto> {
    const { comment, topComment } = await this.findVisibleCommentOrFail(
      commentId,
      user,
    );

    return this.transactionService.run(async ({ manager }) => {
      await this.lockThreadOrFail(topComment.id, manager);
      const reaction = { commentId: comment.id, userId: user.id };
      const removed = await manager.delete(LessonCommentReaction, reaction);
      const isLiked = !removed.affected;
      if (isLiked) {
        await manager.insert(LessonCommentReaction, reaction);
      }

      const likesCount = await manager.countBy(LessonCommentReaction, {
        commentId: comment.id,
      });
      await manager.update(LessonComment, comment.id, { likesCount });

      return { isLiked, likesCount };
    });
  }

  private async findCommentPage(
    where: FindOptionsWhere<LessonComment> | FindOptionsWhere<LessonComment>[],
    pageQuery: PageQueryDto,
    order: FindOptionsOrder<LessonComment>,
  ): Promise<PagedResult<CommentResponseDto>> {
    const [comments, total] = await this.commentRepository.findAndCount({
      where,
      order,
      relations: { author: true },
      skip: pageQuery.skip,
      take: pageQuery.limit,
    });
    const commentResponses = comments.map((comment) =>
      CommentResponseDto.fromEntity(comment),
    );

    return new PagedResult(commentResponses, total, pageQuery.skip);
  }

  private async createReply(
    lessonId: string,
    parentId: string,
    body: string,
    user: LoggedInUser,
  ): Promise<CommentResponseDto> {
    const {
      comment: parent,
      lesson,
      isStaff,
    } = await this.findVisibleCommentOrFail(parentId, user);
    this.checkCanReply(
      parent,
      lessonId,
      isStaff || parent.authorId === user.id,
    );

    const replyId = await this.transactionService.run(async (transaction) => {
      const { manager, addEvent } = transaction;
      const lockedParent = await this.lockThreadOrFail(parent.id, manager);
      const reply = await manager.save(LessonComment, {
        lessonId,
        parentId: parent.id,
        authorId: user.id,
        body,
        authorRole: this.findAuthorRole(isStaff, user),
        isApproved: lockedParent.isApproved,
      });
      if (isStaff) {
        await this.setThreadApproval(parent.id, true, manager);
      }
      addEvent(
        isStaff
          ? this.createEvent(AppEventName.CommentReplied, lesson, [
              parent.authorId,
            ])
          : this.createEvent(AppEventName.CommentFollowUp, lesson, [
              lesson.course.teacherId,
            ]),
      );

      return reply.id;
    });

    return this.findCommentResponse(replyId);
  }

  private checkCanReply(
    parent: LessonComment,
    lessonId: string,
    isStaffOrAsker: boolean,
  ): void {
    if (parent.lessonId !== lessonId || parent.parentId) {
      throw new BadRequestException('Reply to a top comment of this lesson');
    }
    if (!isStaffOrAsker) {
      throw new ForbiddenException(
        'Only the teacher and the student who asked can reply',
      );
    }
  }

  private async findVisibleCommentOrFail(
    commentId: string,
    user: LoggedInUser,
  ): Promise<CommentAccess> {
    const comment = await this.findCommentOrFail(commentId);
    const { lesson, isStaff } =
      await this.lessonAccessService.findOpenLessonOrFail(
        comment.lessonId,
        user,
      );
    const topComment = comment.parentId
      ? await this.findCommentOrFail(comment.parentId)
      : comment;

    const isAsker = topComment.authorId === user.id;
    if (!topComment.isApproved && !isAsker && !isStaff) {
      throw new NotFoundException('Comment not found');
    }

    return { comment, topComment, lesson, isStaff };
  }

  private async findCommentOrFail(commentId: string): Promise<LessonComment> {
    const comment = await this.commentRepository.findOneBy({ id: commentId });
    if (!comment) {
      throw new NotFoundException('Comment not found');
    }

    return comment;
  }

  private async findCommentResponse(
    commentId: string,
  ): Promise<CommentResponseDto> {
    const comment = await this.commentRepository.findOneOrFail({
      where: { id: commentId },
      relations: { author: true },
    });

    return CommentResponseDto.fromEntity(comment);
  }

  private createEvent(
    name: AppEventName,
    lesson: Lesson,
    userIds: string[],
  ): AppEvent {
    return {
      name,
      recipients: { userIds },
      details: { courseTitle: lesson.course.title, itemTitle: lesson.title },
      link: `/lessons/${lesson.id}`,
    };
  }

  // A teacher who takes someone else's course is a student there, and must not
  // stand out as staff
  private findAuthorRole(isStaff: boolean, user: LoggedInUser): Role {
    return isStaff ? user.role : Role.Student;
  }

  private isDoubt(comment: LessonComment): boolean {
    return comment.parentId === null && comment.authorRole === Role.Student;
  }

  // Changes to one thread wait for each other, so a staff reply and the removal
  // of the last one cannot leave the thread in the wrong state
  private async lockThreadOrFail(
    topCommentId: string,
    manager: EntityManager,
  ): Promise<LessonComment> {
    const topComment = await manager.findOne(LessonComment, {
      where: { id: topCommentId },
      lock: { mode: 'pessimistic_write' },
    });
    if (!topComment) {
      throw new NotFoundException('Comment not found');
    }

    return topComment;
  }

  private async setThreadApproval(
    topCommentId: string,
    isApproved: boolean,
    manager: EntityManager,
  ): Promise<void> {
    await manager.update(LessonComment, topCommentId, { isApproved });
    await manager.update(
      LessonComment,
      { parentId: topCommentId },
      { isApproved },
    );
  }

  private async removeWithReplies(
    commentId: string,
    manager: EntityManager,
  ): Promise<void> {
    const replies = await manager.find(LessonComment, {
      select: { id: true },
      where: { parentId: commentId },
    });
    const removedIds = [commentId, ...replies.map((reply) => reply.id)];

    await manager.delete(LessonCommentReaction, { commentId: In(removedIds) });
    await manager.softDelete(LessonComment, removedIds);
  }

  private async hideThreadWithoutStaffReply(
    topCommentId: string,
    manager: EntityManager,
  ): Promise<void> {
    const hasStaffReply = await manager.existsBy(LessonComment, {
      parentId: topCommentId,
      authorRole: Not(Role.Student),
    });
    if (!hasStaffReply) {
      await this.setThreadApproval(topCommentId, false, manager);
    }
  }
}
