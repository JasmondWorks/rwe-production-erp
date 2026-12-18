import cron from 'node-cron';

import { env } from '../../config/env.js';
import { lowStockNotifier } from '../../modules/notifications/low-stock.notifier.js';
import { isMailConfigured } from '../mail/mailer.js';
import { logger } from '../utils/logger.js';

/**
 * Registers the daily low-stock digest, in-process.
 *
 * A single `pnpm start` process on Render's free web plan, not a separate
 * worker: good enough for a once-a-day job, at the cost of silence if the
 * instance happens to be asleep at the scheduled hour. A missed digest is
 * recoverable — the next day's covers the same shortfall — which is why that
 * trade is acceptable here and would not be for anything time-critical.
 */
export function startScheduledJobs(): void {
  if (!isMailConfigured() || !env.LOW_STOCK_ALERT_EMAILS) {
    logger.info('Low-stock digest not scheduled — SMTP or recipients unset');
    return;
  }

  cron.schedule(`0 ${env.LOW_STOCK_ALERT_HOUR} * * *`, () => {
    lowStockNotifier.run().catch((err: unknown) => {
      logger.error({ err }, 'Low-stock digest failed');
    });
  });

  logger.info({ hour: env.LOW_STOCK_ALERT_HOUR }, 'Low-stock digest scheduled');
}
