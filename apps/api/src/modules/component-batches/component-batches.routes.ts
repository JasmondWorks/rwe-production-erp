import { Router } from 'express';

import { validate } from '../../shared/http/validate.js';
import { authenticate } from '../../shared/middleware/authenticate.js';
import { authorize } from '../../shared/middleware/authorize.js';
import { passwordGate } from '../../shared/middleware/password-gate.js';
import { PERMISSIONS } from '../../shared/permissions.js';
import { idParam } from '../../shared/schemas.js';

import { componentBatchesController } from './component-batches.controller.js';
import { adjustBatchBody, codeParam, listComponentBatchesQuery } from './dtos/index.js';

export const componentBatchesRoutes = Router();

componentBatchesRoutes.use(authenticate, passwordGate);

// Everyone can read bags — production needs the picker, store needs the shelf.
componentBatchesRoutes.get(
  '/',
  authorize(...PERMISSIONS.VIEW_STOCK),
  validate({ query: listComponentBatchesQuery }),
  componentBatchesController.list,
);

// Before /:id, or "by-code" would be read as an id.
componentBatchesRoutes.get(
  '/by-code/:code',
  authorize(...PERMISSIONS.VIEW_STOCK),
  validate({ params: codeParam }),
  componentBatchesController.getByCode,
);

componentBatchesRoutes.get(
  '/:id',
  authorize(...PERMISSIONS.VIEW_STOCK),
  validate({ params: idParam }),
  componentBatchesController.getById,
);

componentBatchesRoutes.post(
  '/:id/adjustments',
  authorize(...PERMISSIONS.COMPONENT_ADJUSTMENTS),
  validate({ params: idParam, body: adjustBatchBody }),
  componentBatchesController.adjust,
);
