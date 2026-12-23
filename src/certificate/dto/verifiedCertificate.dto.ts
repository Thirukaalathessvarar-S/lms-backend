import { Certificate } from '../entity/certificate.entity.js';

export enum CertificateValidity {
  Valid = 'valid',
  Revoked = 'revoked',
}

// Anyone can read this, so it must never hold an id or an email
export class VerifiedCertificateDto {
  studentName: string;
  courseTitle: string;
  teacherName: string;
  issuedAt: Date;
  validity: CertificateValidity;

  static fromEntity(certificate: Certificate): VerifiedCertificateDto {
    return {
      studentName: certificate.studentName,
      courseTitle: certificate.courseTitle,
      teacherName: certificate.teacherName,
      issuedAt: certificate.issuedAt,
      validity: certificate.revokedAt
        ? CertificateValidity.Revoked
        : CertificateValidity.Valid,
    };
  }
}
