import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import type { LoggedInUser } from '../common/decorators/currentUser.decorator.js';
import { type AppEvent, AppEventName } from '../common/event/appEvent.js';
import {
  type Transaction,
  TransactionService,
} from '../common/transaction/transaction.service.js';
import { isUniqueViolation } from '../common/utils/isUniqueViolation.js';
import { CompletionService } from '../completion/completion.service.js';
import { CourseService } from '../course/course.service.js';
import { Course } from '../course/entity/course.entity.js';
import { CreateLiveClassDto } from './dto/createLiveClass.dto.js';
import { LessonResponseDto } from './dto/lessonResponse.dto.js';
import { UpdateLiveClassDto } from './dto/updateLiveClass.dto.js';
import { Lesson, LessonType } from './entity/lesson.entity.js';
import { LessonProgressService } from './lessonProgress.service.js';

// Live classes are lessons that need no approval: every change is live at once
@Injectable()
export class LiveClassService {
  constructor(
    @InjectRepository(Lesson)
    private readonly lessonRepository: Repository<Lesson>,
    private readonly transactionService: TransactionService,
    private readonly courseService: CourseService,
    private readonly completionService: CompletionService,
    private readonly lessonProgressService: LessonProgressService,
  ) {}

  async findDeletedLiveClasses(
    courseId: string,
    user: LoggedInUser,
  ): Promise<LessonResponseDto[]> {
    await this.courseService.findEditableCourseOrFail(courseId, user);
    const liveClasses = await this.lessonRepository
      .createQueryBuilder('lesson')
      .withDeleted()
      .where('lesson.courseId = :courseId', { courseId })
      .andWhere('lesson.type = :type', { type: LessonType.Live })
      .andWhere('lesson.deletedAt IS NOT NULL')
      .orderBy('lesson.deletedAt', 'DESC')
      .limit(100)
      .getMany();

    return liveClasses.map((liveClass) =>
      LessonResponseDto.fromEntity(liveClass),
    );
  }

  async createLiveClass(
    courseId: string,
    createLiveClassDto: CreateLiveClassDto,
    user: LoggedInUser,
  ): Promise<LessonResponseDto> {
    const course = await this.courseService.findEditableCourseOrFail(
      courseId,
      user,
    );
    const liveClass = this.lessonRepository.create({
      courseId,
      type: LessonType.Live,
      title: createLiveClassDto.title,
      order: createLiveClassDto.order,
      notes: createLiveClassDto.notes,
      meetingUrl: createLiveClassDto.meetingUrl,
      startsAt: createLiveClassDto.startsAt,
      durationMinutes: createLiveClassDto.durationMinutes,
      isFreePreview: false,
    });

    return this.saveLiveClass(liveClass, course, [
      AppEventName.LiveClassScheduled,
    ]);
  }

  async updateLiveClass(
    lessonId: string,
    updateLiveClassDto: UpdateLiveClassDto,
    user: LoggedInUser,
  ): Promise<LessonResponseDto> {
    const liveClass = await this.findLiveClassOrFail(lessonId);
    const course = await this.courseService.findEditableCourseOrFail(
      liveClass.courseId,
      user,
    );
    const { startsAt, recordingUrl } = updateLiveClassDto;
    const isRescheduled =
      startsAt !== undefined &&
      startsAt.getTime() !== liveClass.startsAt?.getTime();
    const hasNewRecording =
      recordingUrl !== undefined && recordingUrl !== liveClass.recordingUrl;

    this.applyChanges(liveClass, updateLiveClassDto);
    const eventNames: AppEventName[] = [];
    if (isRescheduled) {
      liveClass.cancelledAt = null;
      eventNames.push(AppEventName.LiveClassRescheduled);
    }
    if (hasNewRecording) {
      eventNames.push(AppEventName.LiveClassRecordingAdded);
    }

    return this.saveLiveClass(liveClass, course, eventNames);
  }

  async cancelLiveClass(
    lessonId: string,
    user: LoggedInUser,
  ): Promise<LessonResponseDto> {
    const liveClass = await this.findLiveClassOrFail(lessonId);
    const course = await this.courseService.findEditableCourseOrFail(
      liveClass.courseId,
      user,
    );
    if (liveClass.cancelledAt) {
      throw new ConflictException('This live class is already cancelled');
    }

    liveClass.cancelledAt = new Date();

    return this.saveLiveClass(liveClass, course, [
      AppEventName.LiveClassCancelled,
    ]);
  }

  async removeLiveClass(lessonId: string, user: LoggedInUser): Promise<void> {
    const liveClass = await this.findLiveClassOrFail(lessonId);
    await this.courseService.findEditableCourseOrFail(liveClass.courseId, user);

    await this.transactionService.run(async (transaction) => {
      await transaction.manager.softDelete(Lesson, liveClass.id);
      await this.completionService.updateAllStudents(
        liveClass.courseId,
        transaction,
      );
    });
  }

  async restoreLiveClass(
    lessonId: string,
    user: LoggedInUser,
  ): Promise<LessonResponseDto> {
    const liveClass = await this.lessonRepository.findOne({
      where: { id: lessonId, type: LessonType.Live },
      withDeleted: true,
    });
    if (!liveClass?.deletedAt) {
      throw new NotFoundException('Deleted live class not found');
    }
    const course = await this.courseService.findEditableCourseOrFail(
      liveClass.courseId,
      user,
    );

    liveClass.deletedAt = null;

    return this.saveLiveClass(liveClass, course, []);
  }

  private async findLiveClassOrFail(lessonId: string): Promise<Lesson> {
    const liveClass = await this.lessonRepository.findOneBy({
      id: lessonId,
      type: LessonType.Live,
    });
    if (!liveClass) {
      throw new NotFoundException('Live class not found');
    }

    return liveClass;
  }

  private applyChanges(
    liveClass: Lesson,
    updateLiveClassDto: UpdateLiveClassDto,
  ): void {
    liveClass.title = updateLiveClassDto.title ?? liveClass.title;
    liveClass.order = updateLiveClassDto.order ?? liveClass.order;
    liveClass.notes = updateLiveClassDto.notes ?? liveClass.notes;
    liveClass.meetingUrl =
      updateLiveClassDto.meetingUrl ?? liveClass.meetingUrl;
    liveClass.startsAt = updateLiveClassDto.startsAt ?? liveClass.startsAt;
    liveClass.durationMinutes =
      updateLiveClassDto.durationMinutes ?? liveClass.durationMinutes;
    liveClass.recordingUrl =
      updateLiveClassDto.recordingUrl ?? liveClass.recordingUrl;
  }

  private async saveLiveClass(
    liveClass: Lesson,
    course: Course,
    eventNames: AppEventName[],
  ): Promise<LessonResponseDto> {
    try {
      const savedLiveClass = await this.transactionService.run(
        async (transaction) => {
          const saved = await transaction.manager.save(liveClass);
          for (const name of eventNames) {
            transaction.addEvent(this.createEvent(name, saved, course));
          }
          await this.updateCompletion(saved, eventNames, transaction);

          return saved;
        },
      );

      return LessonResponseDto.fromEntity(savedLiveClass);
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new ConflictException(
          'Another lesson already has this place in the course',
        );
      }
      throw error;
    }
  }

  private async updateCompletion(
    liveClass: Lesson,
    eventNames: AppEventName[],
    transaction: Transaction,
  ): Promise<void> {
    if (eventNames.includes(AppEventName.LiveClassRescheduled)) {
      // The class counts again only when its new time has passed. Students who
      // already completed the lesson keep it.
      await this.lessonProgressService.restartUnfinished(
        [liveClass.id],
        transaction.manager,
      );
    }
    await this.completionService.updateAllStudents(
      liveClass.courseId,
      transaction,
    );
  }

  private createEvent(
    name: AppEventName,
    liveClass: Lesson,
    course: Course,
  ): AppEvent {
    return {
      name,
      recipients: { studentsOfCourseId: course.id },
      details: {
        courseTitle: course.title,
        itemTitle: liveClass.title,
        time: liveClass.startsAt ?? undefined,
      },
      link: `/lessons/${liveClass.id}`,
    };
  }
}
