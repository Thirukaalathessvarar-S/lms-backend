import * as yup from 'yup';

export class RevokeCertificateDto {
  revokeReason: string;
}

export const revokeCertificateSchema: yup.ObjectSchema<RevokeCertificateDto> =
  yup
    .object({ revokeReason: yup.string().trim().required().max(2000) })
    .noUnknown();
