import { Lesson, LessonType } from '../entity/lesson.entity.js';
import type { LessonContent } from '../entity/lessonRevision.entity.js';
import { LessonProgress } from '../entity/lessonProgress.entity.js';
import type { LessonAccess } from '../lessonAccess.service.js';
import { isMeetingOpen } from '../utils/isMeetingOpen.js';
import { ProgressResponseDto } from './progressResponse.dto.js';

export class LessonResponseDto {
  id: string;
  courseId: string;
  title: string;
  order: number;
  type: LessonType;
  videoUrl: string | null;
  durationSeconds: number | null;
  notes: string | null;
  isFreePreview: boolean;
  startsAt: Date | null;
  durationMinutes: number | null;
  meetingUrl: string | null;
  recordingUrl: string | null;
  cancelledAt: Date | null;
  progress: ProgressResponseDto | null;
  // Set when these values wait for approval and are not live yet
  revisionId: string | null;

  // Holds every link, so it is only for the staff of the course
  static fromEntity(lesson: Lesson): LessonResponseDto {
    return {
      id: lesson.id,
      courseId: lesson.courseId,
      title: lesson.title,
      order: lesson.order,
      type: lesson.type,
      videoUrl: lesson.videoUrl,
      durationSeconds: lesson.durationSeconds,
      notes: lesson.notes,
      isFreePreview: lesson.isFreePreview,
      startsAt: lesson.startsAt,
      durationMinutes: lesson.durationMinutes,
      meetingUrl: lesson.meetingUrl,
      recordingUrl: lesson.recordingUrl,
      cancelledAt: lesson.cancelledAt,
      progress: null,
      revisionId: null,
    };
  }

  static fromAccess(
    { lesson, isStaff }: LessonAccess,
    lessonProgress: LessonProgress | null,
  ): LessonResponseDto {
    const response = LessonResponseDto.fromEntity(lesson);
    if (isStaff) {
      return response;
    }

    return {
      ...response,
      meetingUrl: isMeetingOpen(lesson, new Date()) ? lesson.meetingUrl : null,
      progress: lessonProgress
        ? ProgressResponseDto.fromEntity(lessonProgress)
        : null,
    };
  }

  static fromRevision(
    lesson: Lesson,
    changes: Partial<LessonContent>,
    revisionId: string,
  ): LessonResponseDto {
    return { ...LessonResponseDto.fromEntity(lesson), ...changes, revisionId };
  }
}
