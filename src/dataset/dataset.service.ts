import { BadRequestException, Injectable } from '@nestjs/common';
import { CsvError, parse } from 'csv-parse/sync';
import { StorageService } from '../storage/storage.service.js';
import {
  FileType,
  MAX_FILE_SIZE_BYTES,
  type StoredFile,
} from '../storage/storedFile.js';
import { type DatasetTable, SAMPLE_DATABASES } from './sampleDatabases.js';

const MAX_CSV_SIZE_BYTES = 1024 * 1024;
const MAX_CSV_ROWS = 1000;

@Injectable()
export class DatasetService {
  constructor(private readonly storageService: StorageService) {}

  findSampleDatabases(): DatasetTable[] {
    return Object.values(SAMPLE_DATABASES);
  }

  // Only CSV files have a smaller limit than other files
  findMaxSizeBytes(type: FileType): number {
    return type === FileType.Csv ? MAX_CSV_SIZE_BYTES : MAX_FILE_SIZE_BYTES;
  }

  async checkCsv(csvFile: StoredFile): Promise<void> {
    if (csvFile.sizeBytes > MAX_CSV_SIZE_BYTES) {
      throw new BadRequestException('The CSV can be at most 1 MB');
    }

    const csvText = await this.storageService.readText(csvFile);
    const [columns, ...rows] = this.parseCsv(csvText);
    if (!columns || rows.length === 0) {
      throw new BadRequestException(
        'The CSV needs a first row with column names and at least one more row',
      );
    }
    if (rows.length > MAX_CSV_ROWS) {
      throw new BadRequestException(
        `The CSV can have at most ${MAX_CSV_ROWS} rows`,
      );
    }

    const uniqueColumns = new Set(columns.map((name) => name.toLowerCase()));
    const hasGoodColumns =
      !uniqueColumns.has('') && uniqueColumns.size === columns.length;
    if (!hasGoodColumns) {
      throw new BadRequestException(
        'Every CSV column needs its own name in the first row',
      );
    }
  }

  private parseCsv(csvText: string): string[][] {
    try {
      return parse(csvText, { bom: true, skip_empty_lines: true, trim: true });
    } catch (error) {
      if (error instanceof CsvError) {
        throw new BadRequestException(`The CSV is not valid: ${error.message}`);
      }
      throw error;
    }
  }
}
