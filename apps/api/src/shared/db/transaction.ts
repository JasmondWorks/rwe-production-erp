import { Prisma } from '@prisma/client';

import { ConflictError } from '../errors/index.js';
import { logger } from '../utils/logger.js';

import { prisma } from './prisma.js';

const MAX_ATTEMPTS = 3;
const TX_TIMEOUT_MS = 10_000;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Runs `fn` at Serializable isolation, retrying serialization failures.
 *
 * Postgres aborts conflicting transactions with 40001, which Prisma surfaces as
 * P2034. Retrying is correct because the transaction had no effect — but only a
 * bounded number of times, after which the client is told to retry (BFR-07).
 *
 * Backoff carries jitter so two batches racing for the same lots don't retry in
 * lockstep and collide again.
 */
export async function withSerializableTx<T>(
  fn: (tx: Prisma.TransactionClient) => Promise<T>,
): Promise<T> {
  for (let attempt = 1; ; attempt += 1) {
    try {
      return await prisma.$transaction(fn, {
        isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
        timeout: TX_TIMEOUT_MS,
      });
    } catch (error) {
      const isSerializationFailure =
        error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2034';

      if (!isSerializationFailure) throw error;

      if (attempt >= MAX_ATTEMPTS) {
        logger.warn({ attempt }, 'Serialization conflict persisted after retries');
        throw new ConflictError(
          'CONCURRENT_UPDATE',
          'Another change landed first. Please try again.',
        );
      }

      logger.warn({ attempt }, 'Serialization conflict; retrying');
      await sleep(50 * attempt + Math.random() * 50);
    }
  }
}
