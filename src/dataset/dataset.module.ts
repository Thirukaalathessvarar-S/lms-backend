import { Module } from '@nestjs/common';
import { StorageModule } from '../storage/storage.module.js';
import { DatasetController } from './dataset.controller.js';
import { DatasetService } from './dataset.service.js';

@Module({
  imports: [StorageModule],
  controllers: [DatasetController],
  providers: [DatasetService],
  exports: [DatasetService],
})
export class DatasetModule {}
