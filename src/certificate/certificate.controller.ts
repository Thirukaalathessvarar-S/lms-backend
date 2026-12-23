import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Query,
  StreamableFile,
} from '@nestjs/common';
import { Role } from '../common/constants/role.js';
import {
  CurrentUser,
  type LoggedInUser,
} from '../common/decorators/currentUser.decorator.js';
import { Public } from '../common/decorators/public.decorator.js';
import { ResponseMessage } from '../common/decorators/responseMessage.decorator.js';
import { Roles } from '../common/decorators/roles.decorator.js';
import { PageQueryDto, pageQuerySchema } from '../common/dto/pageQuery.dto.js';
import { idSchema } from '../common/schema/idSchema.js';
import type { PagedResult } from '../common/utils/pagedResult.js';
import { CertificateService } from './certificate.service.js';
import { certificateCodeSchema } from './dto/certificateCode.schema.js';
import { CertificateResponseDto } from './dto/certificateResponse.dto.js';
import {
  RevokeCertificateDto,
  revokeCertificateSchema,
} from './dto/revokeCertificate.dto.js';
import { VerifiedCertificateDto } from './dto/verifiedCertificate.dto.js';

@Controller('certificates')
export class CertificateController {
  constructor(private readonly certificateService: CertificateService) {}

  @Get('mine')
  findMyCertificates(
    @Query({ schema: pageQuerySchema }) pageQuery: PageQueryDto,
    @CurrentUser() user: LoggedInUser,
  ): Promise<PagedResult<CertificateResponseDto>> {
    return this.certificateService.findMyCertificates(user.id, pageQuery);
  }

  @Public()
  @Get('verify/:certificateCode')
  verifyCertificate(
    @Param('certificateCode', { schema: certificateCodeSchema })
    certificateCode: string,
  ): Promise<VerifiedCertificateDto> {
    return this.certificateService.verifyCertificate(certificateCode);
  }

  @Get(':certificateId')
  findMyCertificate(
    @Param('certificateId', { schema: idSchema }) certificateId: string,
    @CurrentUser() user: LoggedInUser,
  ): Promise<CertificateResponseDto> {
    return this.certificateService.findMyCertificate(certificateId, user.id);
  }

  @Get(':certificateId/download')
  async downloadCertificate(
    @Param('certificateId', { schema: idSchema }) certificateId: string,
    @CurrentUser() user: LoggedInUser,
  ): Promise<StreamableFile> {
    const pdf = await this.certificateService.createCertificatePdf(
      certificateId,
      user.id,
    );

    return new StreamableFile(pdf, {
      type: 'application/pdf',
      disposition: 'attachment; filename="certificate.pdf"',
    });
  }

  // Uses the code and not the id, because the code is what an admin can read
  // on the certificate
  @Roles(Role.Admin)
  @ResponseMessage('certificate revoked')
  @Patch(':certificateCode/revoke')
  revokeCertificate(
    @Param('certificateCode', { schema: certificateCodeSchema })
    certificateCode: string,
    @Body({ schema: revokeCertificateSchema })
    revokeCertificateDto: RevokeCertificateDto,
  ): Promise<CertificateResponseDto> {
    return this.certificateService.revokeCertificate(
      certificateCode,
      revokeCertificateDto.revokeReason,
    );
  }
}
