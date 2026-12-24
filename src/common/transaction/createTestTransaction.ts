import type { EntityManager } from 'typeorm';
import type { AppEvent } from '../event/appEvent.js';
import type { Transaction, TransactionService } from './transaction.service.js';

// For unit tests: runs the work straight away and remembers the events
export function createTestTransaction(manager: object) {
  const events: AppEvent[] = [];
  const transaction: Transaction = {
    manager: manager as unknown as EntityManager,
    addEvent: (event) => events.push(event),
  };
  const transactionService = {
    run: (work: (value: Transaction) => unknown) => work(transaction),
  } as unknown as TransactionService;

  return { transaction, transactionService, events };
}
