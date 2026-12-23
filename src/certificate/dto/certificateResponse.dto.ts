import { Certificate } from '../entity/certificate.entity.js';

export class CertificateResponseDto {
  id: string;
  certificateCode: string;
  courseId: string;
  studentName: string;
  courseTitle: string;
  teacherName: string;
  issuedAt: Date;
  revokedAt: Date | null;
  revokeReason: string | null;

  static fromEntity(certificate: Certificate): CertificateResponseDto {
    return {
      id: certificate.id,
      certificateCode: certificate.certificateCode,
      courseId: certificate.courseId,
      studentName: certificate.studentName,
      courseTitle: certificate.courseTitle,
      teacherName: certificate.teacherName,
      issuedAt: certificate.issuedAt,
      revokedAt: certificate.revokedAt,
      revokeReason: certificate.revokeReason,
    };
  }
}
