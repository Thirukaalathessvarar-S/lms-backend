import { Module } from '@nestjs/common';
import { CertificateModule } from '../certificate/certificate.module.js';
import { CompletionService } from './completion.service.js';
import { CompletionQueryService } from './completionQuery.service.js';

@Module({
  imports: [CertificateModule],
  providers: [CompletionService, CompletionQueryService],
  exports: [CompletionService],
})
export class CompletionModule {}
