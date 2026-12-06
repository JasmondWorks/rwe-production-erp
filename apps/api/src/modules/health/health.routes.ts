import { Router } from 'express';

import { prisma } from '../../shared/db/prisma.js';

export const healthRoutes = Router();

/** Public. Reports the process is up and that the database answers (BFR-12). */
healthRoutes.get('/', async (_req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    res.status(200).json({ data: { status: 'ok', db: 'up', time: new Date().toISOString() } });
  } catch {
    res.status(503).json({ data: { status: 'degraded', db: 'down', time: new Date().toISOString() } });
  }
});
