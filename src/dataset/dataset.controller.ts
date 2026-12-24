import { Controller, Get } from '@nestjs/common';
import { DatasetService } from './dataset.service.js';
import type { DatasetTable } from './sampleDatabases.js';

@Controller('datasets')
export class DatasetController {
  constructor(private readonly datasetService: DatasetService) {}

  @Get('samples')
  findSampleDatabases(): DatasetTable[] {
    return this.datasetService.findSampleDatabases();
  }
}
