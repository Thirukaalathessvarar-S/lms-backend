import { Injectable } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { DataSource, EntityManager } from 'typeorm';
import type { AppEvent } from '../event/appEvent.js';

export type Transaction = {
  manager: EntityManager;
  addEvent: (event: AppEvent) => void;
};

@Injectable()
export class TransactionService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly eventEmitter: EventEmitter2,
  ) {}

  // The events wait until the commit, so nobody is told about a change that was
  // rolled back
  async run<Result>(
    work: (transaction: Transaction) => Promise<Result>,
  ): Promise<Result> {
    const events: AppEvent[] = [];
    const result = await this.dataSource.transaction((manager) =>
      work({ manager, addEvent: (event) => events.push(event) }),
    );

    for (const event of events) {
      this.eventEmitter.emit(event.name, event);
    }

    return result;
  }
}
