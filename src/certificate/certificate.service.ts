import { randomBytes } from 'node:crypto';
import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, Repository } from 'typeorm';
import { PageQueryDto } from '../common/dto/pageQuery.dto.js';
import { PagedResult } from '../common/utils/pagedResult.js';
import { Enrollment } from '../enrollment/entity/enrollment.entity.js';
import { User } from '../user/entity/user.entity.js';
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
  ) {}

  async issueCertificate(
    enrollmentId: string,
    manager: EntityManager,
  ): Promise<void> {
    const enrollment = await manager.findOneOrFail(Enrollment, {
      where: { id: enrollmentId },
      relations: { student: true, course: { teacher: true } },
      withDeleted: true,
    });

    // One certificate per enrollment: issuing again keeps the existing one
    await manager
      .createQueryBuilder()
      .insert()
      .into(Certificate)
      .values({
        certificateCode: randomBytes(CERTIFICATE_CODE_BYTES).toString('hex'),
        studentId: enrollment.studentId,
        courseId: enrollment.courseId,
        enrollmentId: enrollment.id,
        studentName: this.fullName(enrollment.student),
        courseTitle: enrollment.course.title,
        teacherName: this.fullName(enrollment.course.teacher),
      })
      .orIgnore()
      .execute();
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
    const certificateResponses = certificates.map(
      CertificateResponseDto.fromEntity,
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
    if (certificate.revokedAt) {
      throw new ConflictException('This certificate is already revoked');
    }

    certificate.revokedAt = new Date();
    certificate.revokeReason = revokeReason;
    const savedCertificate = await this.certificateRepository.save(certificate);

    return CertificateResponseDto.fromEntity(savedCertificate);
  }

  private fullName(user: User): string {
    return `${user.firstName} ${user.lastName}`;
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
