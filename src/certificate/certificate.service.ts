import { randomBytes } from 'node:crypto';
import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { In, IsNull, Repository } from 'typeorm';
import { PageQueryDto } from '../common/dto/pageQuery.dto.js';
import { type AppEvent, AppEventName } from '../common/event/appEvent.js';
import {
  type Transaction,
  TransactionService,
} from '../common/transaction/transaction.service.js';
import { fullName } from '../common/utils/fullName.js';
import { PagedResult } from '../common/utils/pagedResult.js';
import { Enrollment } from '../enrollment/entity/enrollment.entity.js';
import { CertificateResponseDto } from './dto/certificateResponse.dto.js';
import { VerifiedCertificateDto } from './dto/verifiedCertificate.dto.js';
import { Certificate } from './entity/certificate.entity.js';
import { buildCertificatePdf } from './utils/buildCertificatePdf.js';

const CERTIFICATE_CODE_BYTES = 20;

@Injectable()
export class CertificateService {
  constructor(
    @InjectRepository(Certificate)
    private readonly certificateRepository: Repository<Certificate>,
    private readonly configService: ConfigService,
    private readonly transactionService: TransactionService,
  ) {}

  // Restores the certificates that a penalty revoked, with the same code, and
  // issues the ones that do not exist yet
  async issueCertificates(
    enrollmentIds: string[],
    transaction: Transaction,
  ): Promise<void> {
    const existingCertificates = await transaction.manager.findBy(Certificate, {
      enrollmentId: In(enrollmentIds),
    });
    const existingIds = existingCertificates.map(
      (certificate) => certificate.enrollmentId,
    );
    const newIds = enrollmentIds.filter((id) => !existingIds.includes(id));

    await this.restoreCertificates(existingCertificates, transaction);
    await this.createCertificates(newIds, transaction);
  }

  async revokeForPenalty(
    enrollmentId: string,
    revokeReason: string,
    { manager, addEvent }: Transaction,
  ): Promise<void> {
    const certificate = await manager.findOneBy(Certificate, {
      enrollmentId,
      revokedAt: IsNull(),
    });
    if (!certificate) {
      return;
    }

    certificate.revokedAt = new Date();
    certificate.revokeReason = revokeReason;
    certificate.revokedByPenalty = true;
    await manager.save(certificate);
    addEvent(this.createEvent(AppEventName.CertificateRevoked, certificate));
  }

  async findMyCertificates(
    studentId: string,
    pageQuery: PageQueryDto,
  ): Promise<PagedResult<CertificateResponseDto>> {
    const [certificates, total] = await this.certificateRepository.findAndCount(
      {
        where: { studentId },
        order: { issuedAt: 'DESC', id: 'ASC' },
        skip: pageQuery.skip,
        take: pageQuery.limit,
      },
    );
    const certificateResponses = certificates.map((certificate) =>
      CertificateResponseDto.fromEntity(certificate),
    );

    return new PagedResult(certificateResponses, total, pageQuery.skip);
  }

  async findMyCertificate(
    certificateId: string,
    studentId: string,
  ): Promise<CertificateResponseDto> {
    const certificate = await this.findOwnCertificateOrFail(
      certificateId,
      studentId,
    );

    return CertificateResponseDto.fromEntity(certificate);
  }

  async createCertificatePdf(
    certificateId: string,
    studentId: string,
  ): Promise<Buffer> {
    const certificate = await this.findOwnCertificateOrFail(
      certificateId,
      studentId,
    );
    if (certificate.revokedAt) {
      throw new ConflictException('This certificate has been revoked');
    }

    const verifyUrl = this.configService.getOrThrow<string>(
      'CERTIFICATE_VERIFY_URL',
    );

    return buildCertificatePdf(
      certificate,
      `${verifyUrl}/${certificate.certificateCode}`,
    );
  }

  async verifyCertificate(
    certificateCode: string,
  ): Promise<VerifiedCertificateDto> {
    const certificate = await this.findCertificateByCodeOrFail(certificateCode);

    return VerifiedCertificateDto.fromEntity(certificate);
  }

  async revokeCertificate(
    certificateCode: string,
    revokeReason: string,
  ): Promise<CertificateResponseDto> {
    const certificate = await this.findCertificateByCodeOrFail(certificateCode);
    if (certificate.revokedAt && !certificate.revokedByPenalty) {
      throw new ConflictException('This certificate is already revoked');
    }

    certificate.revokedAt = new Date();
    certificate.revokeReason = revokeReason;
    certificate.revokedByPenalty = false;
    await this.transactionService.run(async ({ manager, addEvent }) => {
      await manager.save(certificate);
      addEvent(this.createEvent(AppEventName.CertificateRevoked, certificate));
    });

    return CertificateResponseDto.fromEntity(certificate);
  }

  private async restoreCertificates(
    certificates: Certificate[],
    { manager, addEvent }: Transaction,
  ): Promise<void> {
    const revokedCertificates = certificates.filter(
      (certificate) => certificate.revokedByPenalty,
    );
    for (const certificate of revokedCertificates) {
      certificate.revokedAt = null;
      certificate.revokeReason = null;
      certificate.revokedByPenalty = false;
      addEvent(this.createEvent(AppEventName.CertificateRestored, certificate));
    }

    await manager.save(revokedCertificates);
  }

  private async createCertificates(
    enrollmentIds: string[],
    { manager, addEvent }: Transaction,
  ): Promise<void> {
    const enrollments = await manager.find(Enrollment, {
      where: { id: In(enrollmentIds) },
      relations: { student: true, course: { teacher: true } },
      withDeleted: true,
    });
    const certificates = enrollments.map((enrollment) =>
      manager.create(Certificate, {
        certificateCode: randomBytes(CERTIFICATE_CODE_BYTES).toString('hex'),
        studentId: enrollment.studentId,
        courseId: enrollment.courseId,
        enrollmentId: enrollment.id,
        studentName: fullName(enrollment.student),
        courseTitle: enrollment.course.title,
        teacherName: fullName(enrollment.course.teacher),
      }),
    );

    await manager.save(certificates);
    for (const certificate of certificates) {
      addEvent(this.createEvent(AppEventName.CertificateIssued, certificate));
    }
  }

  private createEvent(name: AppEventName, certificate: Certificate): AppEvent {
    return {
      name,
      recipients: { userIds: [certificate.studentId] },
      details: {
        courseTitle: certificate.courseTitle,
        reason: certificate.revokeReason ?? undefined,
      },
      link: `/certificates/${certificate.id}`,
    };
  }

  private async findOwnCertificateOrFail(
    certificateId: string,
    studentId: string,
  ): Promise<Certificate> {
    const certificate = await this.certificateRepository.findOneBy({
      id: certificateId,
      studentId,
    });
    if (!certificate) {
      throw new NotFoundException('Certificate not found');
    }

    return certificate;
  }

  private async findCertificateByCodeOrFail(
    certificateCode: string,
  ): Promise<Certificate> {
    const certificate = await this.certificateRepository.findOneBy({
      certificateCode,
    });
    if (!certificate) {
      throw new NotFoundException('Certificate not found');
    }

    return certificate;
  }
}
