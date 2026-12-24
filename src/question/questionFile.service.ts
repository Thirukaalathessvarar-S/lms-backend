import { Injectable } from '@nestjs/common';
import type { LoggedInUser } from '../common/decorators/currentUser.decorator.js';
import { CourseService } from '../course/course.service.js';
import { DatasetService } from '../dataset/dataset.service.js';
import { UploadRequestDto } from '../storage/dto/uploadRequest.dto.js';
import { UploadResponseDto } from '../storage/dto/uploadResponse.dto.js';
import { type FileRules, StorageService } from '../storage/storage.service.js';
import { FileType } from '../storage/storedFile.js';
import type { QuestionSettings } from './questionSettings.js';
import type { QuestionLinks } from './utils/shownQuestion.js';

// The files teachers add to questions: hotspot images and CSV tables
@Injectable()
export class QuestionFileService {
  constructor(
    private readonly courseService: CourseService,
    private readonly datasetService: DatasetService,
    private readonly storageService: StorageService,
  ) {}

  async createUpload(
    courseId: string,
    uploadRequest: UploadRequestDto,
    user: LoggedInUser,
  ): Promise<UploadResponseDto> {
    await this.courseService.findEditableCourseOrFail(courseId, user);
    const allowedTypes = [FileType.Csv, FileType.Jpg, FileType.Png];

    return this.storageService.createUpload(uploadRequest, {
      ...this.fileRules(courseId, allowedTypes),
      maxSizeBytes: this.datasetService.findMaxSizeBytes(uploadRequest.type),
    });
  }

  async checkFiles(
    courseId: string,
    settings: QuestionSettings,
  ): Promise<void> {
    if ('image' in settings) {
      await this.storageService.checkUploaded(
        settings.image,
        this.fileRules(courseId, [FileType.Jpg, FileType.Png]),
      );
    }

    if ('csvFile' in settings && settings.csvFile) {
      await this.storageService.checkUploaded(
        settings.csvFile,
        this.fileRules(courseId, [FileType.Csv]),
      );
      await this.datasetService.checkCsv(settings.csvFile);
    }
  }

  async createLinks(settings: QuestionSettings): Promise<QuestionLinks> {
    if ('image' in settings) {
      const imageUrl = await this.storageService.createDownloadUrl(
        settings.image,
      );

      return { imageUrl };
    }
    if ('csvFile' in settings && settings.csvFile) {
      const csvUrl = await this.storageService.createDownloadUrl(
        settings.csvFile,
      );

      return { csvUrl };
    }

    return {};
  }

  private fileRules(courseId: string, allowedTypes: FileType[]): FileRules {
    return { folder: `questions/${courseId}`, allowedTypes };
  }
}
