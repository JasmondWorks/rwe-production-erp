import { Router } from 'express';

import { ok } from '../../shared/http/respond.js';
import { authenticate } from '../../shared/middleware/authenticate.js';
import { authorize } from '../../shared/middleware/authorize.js';
import { passwordGate } from '../../shared/middleware/password-gate.js';
import { PERMISSIONS } from '@erp/contracts/shared/permissions';

import { dashboardService } from './dashboard.service.js';

export const dashboardRoutes = Router();

dashboardRoutes.use(authenticate, passwordGate, authorize(...PERMISSIONS.DASHBOARD));

dashboardRoutes.get('/summary', async (_req, res) => {
  ok(res, await dashboardService.summary());
});
