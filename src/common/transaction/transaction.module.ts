import { Global, Module } from '@nestjs/common';
import { TransactionService } from './transaction.service.js';

@Global()
@Module({
  providers: [TransactionService],
  exports: [TransactionService],
})
export class TransactionModule {}
