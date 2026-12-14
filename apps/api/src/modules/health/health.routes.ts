import { Router } from 'express';

import { prisma } from '../../shared/db/prisma.js';

export const healthRoutes = Router();

/**
 * Public liveness probe. Deliberately touches nothing downstream: a platform
 * health check restarts the instance when this fails, and a database blip is
 * not a reason to restart a healthy process. Render points here.
 */
healthRoutes.get('/live', (_req, res) => {
  res.status(200).json({ data: { status: 'ok', time: new Date().toISOString() } });
});

/**
 * Public readiness. Reports the process is up and that the database answers
 * (BFR-12) — this is the one to watch in monitoring, not to restart on.
 */
healthRoutes.get('/', async (_req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    res.status(200).json({ data: { status: 'ok', db: 'up', time: new Date().toISOString() } });
  } catch {
    res.status(503).json({ data: { status: 'degraded', db: 'down', time: new Date().toISOString() } });
  }
});
