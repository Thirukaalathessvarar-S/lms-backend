import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import type { Repository } from 'typeorm';
import { Role } from '../common/constants/role.js';
import { createTestTransaction } from '../common/transaction/createTestTransaction.js';
import { LessonComment } from './entity/lessonComment.entity.js';
import type { LessonAccessService } from './lessonAccess.service.js';
import { LessonCommentService } from './lessonComment.service.js';

const asker = { id: 'student-1', role: Role.Student };
const otherStudent = { id: 'student-2', role: Role.Student };
const teacher = { id: 'teacher-1', role: Role.Teacher };

const doubt = {
  id: 'doubt-1',
  lessonId: 'lesson-1',
  parentId: null,
  authorId: asker.id,
  authorRole: Role.Student,
  isApproved: false,
};

function createServiceWith(comment: object) {
  const commentRepository = {
    create: vi.fn((values) => values),
    save: vi.fn(async (savedComment) => ({ id: 'new-1', ...savedComment })),
    findOneBy: vi.fn().mockResolvedValue(comment),
    findOneOrFail: vi.fn().mockResolvedValue({ author: {} }),
  };
  const manager = {
    findOne: vi.fn().mockResolvedValue(comment),
    save: vi.fn().mockResolvedValue({ id: 'reply-1' }),
    update: vi.fn(),
  };
  const { transactionService, events } = createTestTransaction(manager);
  const lessonAccessService = {
    findOpenLessonOrFail: vi.fn(async (_lessonId, user) => ({
      isStaff: user.id === teacher.id,
      lesson: { id: 'lesson-1', course: { teacherId: teacher.id } },
    })),
  };
  const lessonCommentService = new LessonCommentService(
    commentRepository as unknown as Repository<LessonComment>,
    transactionService,
    lessonAccessService as unknown as LessonAccessService,
  );

  return { lessonCommentService, manager, events };
}

describe('LessonCommentService', () => {
  it('saves the doubt of a student hidden', async () => {
    const { lessonCommentService, manager, events } = createServiceWith({});

    await lessonCommentService.createComment(
      'lesson-1',
      { body: 'Why?' },
      asker,
    );

    expect(manager.save).toHaveBeenCalledWith(
      expect.objectContaining({ isApproved: false, authorRole: Role.Student }),
    );
    expect(events[0].recipients.userIds).toEqual([teacher.id]);
  });

  it('publishes the thread when staff reply', async () => {
    const { lessonCommentService, manager } = createServiceWith(doubt);

    await lessonCommentService.createComment(
      'lesson-1',
      { body: 'Because', parentId: doubt.id },
      teacher,
    );

    expect(manager.update).toHaveBeenCalledWith(LessonComment, doubt.id, {
      isApproved: true,
    });
    expect(manager.update).toHaveBeenCalledWith(
      LessonComment,
      { parentId: doubt.id },
      { isApproved: true },
    );
  });

  it('keeps a reply of the asker hidden while the doubt is hidden', async () => {
    const { lessonCommentService, manager } = createServiceWith(doubt);

    await lessonCommentService.createComment(
      'lesson-1',
      { body: 'More details', parentId: doubt.id },
      asker,
    );

    expect(manager.save).toHaveBeenCalledWith(
      LessonComment,
      expect.objectContaining({ isApproved: false }),
    );
    expect(manager.update).not.toHaveBeenCalled();
  });

  it('stops other students from replying in a live thread', async () => {
    const { lessonCommentService } = createServiceWith({
      ...doubt,
      isApproved: true,
    });

    await expect(
      lessonCommentService.createComment(
        'lesson-1',
        { body: 'Same here', parentId: doubt.id },
        otherStudent,
      ),
    ).rejects.toThrow(ForbiddenException);
  });

  it('hides a doubt without a staff reply from other students', async () => {
    const { lessonCommentService } = createServiceWith(doubt);

    await expect(
      lessonCommentService.toggleLike(doubt.id, otherStudent),
    ).rejects.toThrow(NotFoundException);
  });

  it('allows replies to top comments only', async () => {
    const { lessonCommentService } = createServiceWith({
      ...doubt,
      parentId: 'other-comment',
    });

    await expect(
      lessonCommentService.createComment(
        'lesson-1',
        { body: 'Deeper', parentId: doubt.id },
        teacher,
      ),
    ).rejects.toThrow(BadRequestException);
  });

  it('hides the thread again when the doubt is edited', async () => {
    const { lessonCommentService, manager } = createServiceWith({
      ...doubt,
      isApproved: true,
    });

    await lessonCommentService.updateComment(doubt.id, 'Edited', asker);

    expect(manager.update).toHaveBeenCalledWith(LessonComment, doubt.id, {
      isApproved: false,
    });
  });
});
