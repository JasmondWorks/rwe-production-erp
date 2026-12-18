import { createApp } from './app.js';
import { env } from './config/env.js';
import { prisma } from './shared/db/prisma.js';
import { startScheduledJobs } from './shared/jobs/scheduler.js';
import { logger } from './shared/utils/logger.js';

const app = createApp();
const server = app.listen(env.PORT, () => {
  logger.info({ port: env.PORT, env: env.NODE_ENV }, 'API listening');
  startScheduledJobs();
});

async function shutdown(signal: string): Promise<void> {
  logger.info({ signal }, 'Shutting down');

  server.close(async (err) => {
    if (err) logger.error({ err }, 'Error closing server');
    await prisma.$disconnect();
    process.exit(err ? 1 : 0);
  });

  // Don't hang forever on a stuck connection.
  setTimeout(() => process.exit(1), 10_000).unref();
}

process.on('SIGTERM', () => void shutdown('SIGTERM'));
process.on('SIGINT', () => void shutdown('SIGINT'));

process.on('unhandledRejection', (reason) => {
  logger.fatal({ reason }, 'Unhandled rejection');
  process.exit(1);
});
