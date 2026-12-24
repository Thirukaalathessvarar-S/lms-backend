import { ConflictException, NotFoundException } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import type { Repository } from 'typeorm';
import { AppEventName } from '../common/event/appEvent.js';
import { createTestTransaction } from '../common/transaction/createTestTransaction.js';
import { CertificateService } from './certificate.service.js';
import { CertificateValidity } from './dto/verifiedCertificate.dto.js';
import type { Certificate } from './entity/certificate.entity.js';

const validCertificate: Partial<Certificate> = {
  id: 'certificate-1',
  studentId: 'student-1',
  certificateCode: 'code-1',
  studentName: 'Asha Rao',
  courseTitle: 'Forex',
  teacherName: 'Ravi Kumar',
  issuedAt: new Date('2026-01-01'),
  revokedAt: null,
};
const revokedCertificate = { ...validCertificate, revokedAt: new Date() };

function createServiceWith(certificate: Partial<Certificate> | null) {
  const certificateRepository = {
    findOneBy: vi.fn().mockResolvedValue(certificate && { ...certificate }),
    save: vi.fn(async (savedCertificate) => savedCertificate),
  };
  const configService = { getOrThrow: () => 'https://example.com/verify' };

  return new CertificateService(
    certificateRepository as unknown as Repository<Certificate>,
    configService as unknown as ConfigService,
    createTestTransaction({ save: vi.fn() }).transactionService,
  );
}

describe('CertificateService', () => {
  it('shows no id or email when a certificate is verified', async () => {
    const certificateService = createServiceWith(validCertificate);

    const verifiedCertificate =
      await certificateService.verifyCertificate('code-1');

    expect(verifiedCertificate).toEqual({
      studentName: 'Asha Rao',
      courseTitle: 'Forex',
      teacherName: 'Ravi Kumar',
      issuedAt: validCertificate.issuedAt,
      validity: CertificateValidity.Valid,
    });
  });

  it('answers with not found for an unknown code', async () => {
    const certificateService = createServiceWith(null);

    await expect(certificateService.verifyCertificate('x')).rejects.toThrow(
      NotFoundException,
    );
  });

  it('creates a PDF', async () => {
    const certificateService = createServiceWith(validCertificate);

    const pdf = await certificateService.createCertificatePdf(
      'certificate-1',
      'student-1',
    );

    expect(pdf.subarray(0, 4).toString()).toBe('%PDF');
  });

  it('does not create a PDF of a revoked certificate', async () => {
    const certificateService = createServiceWith(revokedCertificate);

    await expect(
      certificateService.createCertificatePdf('certificate-1', 'student-1'),
    ).rejects.toThrow(ConflictException);
  });

  it('saves the reason when a certificate is revoked', async () => {
    const certificateService = createServiceWith(validCertificate);

    const certificate = await certificateService.revokeCertificate(
      'code-1',
      'Issued by mistake',
    );

    expect(certificate.revokedAt).toBeInstanceOf(Date);
    expect(certificate.revokeReason).toBe('Issued by mistake');
  });

  it('does not revoke a certificate twice', async () => {
    const certificateService = createServiceWith(revokedCertificate);

    await expect(
      certificateService.revokeCertificate('code-1', 'Again'),
    ).rejects.toThrow(ConflictException);
  });

  it('gives back a certificate that a penalty had revoked', async () => {
    const certificateService = createServiceWith(null);
    const certificate = {
      ...revokedCertificate,
      enrollmentId: 'enrollment-1',
      revokedByPenalty: true,
    };
    const { transaction, events } = createTestTransaction({
      findBy: async () => [certificate],
      find: async () => [],
      save: vi.fn(),
    });

    await certificateService.issueCertificates(['enrollment-1'], transaction);

    expect(certificate.revokedAt).toBeNull();
    expect(certificate.certificateCode).toBe('code-1');
    expect(events[0].name).toBe(AppEventName.CertificateRestored);
  });

  it('does not give back a certificate that an admin revoked', async () => {
    const certificateService = createServiceWith(null);
    const certificate = {
      ...revokedCertificate,
      enrollmentId: 'enrollment-1',
      revokedByPenalty: false,
    };
    const { transaction } = createTestTransaction({
      findBy: async () => [certificate],
      find: async () => [],
      save: vi.fn(),
    });

    await certificateService.issueCertificates(['enrollment-1'], transaction);

    expect(certificate.revokedAt).not.toBeNull();
  });
});
