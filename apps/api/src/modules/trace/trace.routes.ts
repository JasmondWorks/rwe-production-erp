import { Router } from 'express';

import { validate } from '../../shared/http/validate.js';
import { authenticate } from '../../shared/middleware/authenticate.js';
import { authorize } from '../../shared/middleware/authorize.js';
import { passwordGate } from '../../shared/middleware/password-gate.js';
import { PERMISSIONS } from '@erp/contracts/shared/permissions';
import { idParam } from '@erp/contracts/shared/schemas';

import { traceCodeParam } from '@erp/contracts/modules/trace/dtos/index';
import { traceController } from './trace.controller.js';

export const traceRoutes = Router();

// Everyone can trace — it is a read-only question about recorded history, and
// restricting it would only slow down the person holding a faulty board.
traceRoutes.use(authenticate, passwordGate, authorize(...PERMISSIONS.TRACE));

traceRoutes.get(
  '/sub-batches/:code',
  validate({ params: traceCodeParam }),
  traceController.subBatch,
);

traceRoutes.get(
  '/component-batches/:code',
  validate({ params: traceCodeParam }),
  traceController.componentBatch,
);

traceRoutes.get(
  '/manufacturers/:id',
  validate({ params: idParam }),
  traceController.manufacturer,
);

traceRoutes.get('/suppliers/:id', validate({ params: idParam }), traceController.supplier);
