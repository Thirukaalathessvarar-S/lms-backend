import { randomUUID } from 'node:crypto';
import {
  GetObjectCommand,
  HeadObjectCommand,
  type HeadObjectCommandOutput,
  NotFound,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { BadRequestException, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { UploadRequestDto } from './dto/uploadRequest.dto.js';
import { UploadResponseDto } from './dto/uploadResponse.dto.js';
import {
  CONTENT_TYPES,
  type FileType,
  MAX_FILE_SIZE_BYTES,
  type StoredFile,
} from './storedFile.js';

const URL_EXPIRES_IN_SECONDS = 5 * 60;

export type FileRules = {
  // Files are kept per owner in a folder, so nobody can hand in a file that
  // someone else uploaded
  folder: string;
  allowedTypes: FileType[];
  maxSizeBytes?: number;
};

@Injectable()
export class StorageService {
  private client: S3Client | null = null;

  constructor(private readonly configService: ConfigService) {}

  async createUpload(
    uploadRequest: UploadRequestDto,
    rules: FileRules,
  ): Promise<UploadResponseDto> {
    this.checkRules(uploadRequest, rules);

    const key = `${rules.folder}/${randomUUID()}.${uploadRequest.type}`;
    const contentType = CONTENT_TYPES[uploadRequest.type];
    const command = new PutObjectCommand({
      Bucket: this.findBucket(),
      Key: key,
      ContentType: contentType,
      ContentLength: uploadRequest.sizeBytes,
    });
    const uploadUrl = await getSignedUrl(this.findClient(), command, {
      expiresIn: URL_EXPIRES_IN_SECONDS,
      signableHeaders: new Set(['content-type', 'content-length']),
    });

    return { file: { ...uploadRequest, key }, uploadUrl, contentType };
  }

  // Looks at the uploaded file itself: what the browser says is not trusted
  async checkUploaded(file: StoredFile, rules: FileRules): Promise<void> {
    this.checkRules(file, rules);
    if (!file.key.startsWith(`${rules.folder}/`)) {
      throw new BadRequestException('This file belongs to someone else');
    }

    const uploadedFile = await this.findUploadedFileOrFail(file);
    const isSameFile =
      uploadedFile.ContentLength === file.sizeBytes &&
      uploadedFile.ContentType === CONTENT_TYPES[file.type];
    if (!isSameFile) {
      throw new BadRequestException(
        `${file.name} is not the file that was announced`,
      );
    }
  }

  createDownloadUrl(file: StoredFile): Promise<string> {
    const command = new GetObjectCommand({
      Bucket: this.findBucket(),
      Key: file.key,
      ResponseContentDisposition: `attachment; filename*=UTF-8''${encodeURIComponent(file.name)}`,
    });

    return getSignedUrl(this.findClient(), command, {
      expiresIn: URL_EXPIRES_IN_SECONDS,
    });
  }

  async readText(file: StoredFile): Promise<string> {
    const storedObject = await this.findClient().send(
      new GetObjectCommand({ Bucket: this.findBucket(), Key: file.key }),
    );
    const text = await storedObject.Body?.transformToString();

    return text ?? '';
  }

  private checkRules(
    file: { name: string; type: FileType; sizeBytes: number },
    rules: FileRules,
  ): void {
    if (!rules.allowedTypes.includes(file.type)) {
      throw new BadRequestException(
        `${file.name}: allowed types are ${rules.allowedTypes.join(', ')}`,
      );
    }

    const maxSizeBytes = rules.maxSizeBytes ?? MAX_FILE_SIZE_BYTES;
    if (file.sizeBytes > maxSizeBytes) {
      throw new BadRequestException(`${file.name} is too large`);
    }
  }

  private async findUploadedFileOrFail(
    file: StoredFile,
  ): Promise<HeadObjectCommandOutput> {
    try {
      return await this.findClient().send(
        new HeadObjectCommand({ Bucket: this.findBucket(), Key: file.key }),
      );
    } catch (error) {
      if (error instanceof NotFound) {
        throw new BadRequestException(`${file.name} was not uploaded`);
      }
      throw error;
    }
  }

  private findBucket(): string {
    return this.configService.getOrThrow<string>('STORAGE_BUCKET');
  }

  // Created on first use, so the app also starts without storage settings
  private findClient(): S3Client {
    this.client ??= new S3Client({
      endpoint: this.configService.getOrThrow<string>('STORAGE_ENDPOINT'),
      region: this.configService.getOrThrow<string>('STORAGE_REGION'),
      forcePathStyle: true,
      // Without this the signed link asks the browser for a checksum
      requestChecksumCalculation: 'WHEN_REQUIRED',
      credentials: {
        accessKeyId: this.configService.getOrThrow<string>(
          'STORAGE_ACCESS_KEY_ID',
        ),
        secretAccessKey: this.configService.getOrThrow<string>(
          'STORAGE_SECRET_ACCESS_KEY',
        ),
      },
    });

    return this.client;
  }
}
