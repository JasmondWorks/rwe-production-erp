import { Router } from 'express';

import { validate } from '../../shared/http/validate.js';
import { authenticate } from '../../shared/middleware/authenticate.js';
import { authorize } from '../../shared/middleware/authorize.js';
import { passwordGate } from '../../shared/middleware/password-gate.js';
import { PERMISSIONS } from '@erp/contracts/shared/permissions';
import { idParam } from '@erp/contracts/shared/schemas';

import {
  closeSubBatchBody,
  listProductionQuery,
  rollOverBody,
  simulateProductionBody,
  startProductionBody,
  swapSourcesBody,
} from '@erp/contracts/modules/production/dtos/index';
import { productionController } from './production.controller.js';

export const productionRoutes = Router();

productionRoutes.use(authenticate, passwordGate);

productionRoutes.get(
  '/',
  authorize(...PERMISSIONS.VIEW_BATCHES),
  validate({ query: listProductionQuery }),
  productionController.list,
);

productionRoutes.post(
  '/',
  authorize(...PERMISSIONS.MANAGE_BATCHES),
  validate({ body: startProductionBody }),
  productionController.start,
);

productionRoutes.get(
  '/:id',
  authorize(...PERMISSIONS.VIEW_BATCHES),
  validate({ params: idParam }),
  productionController.getById,
);

/** Mints the ID printed on every unit in the sub-batch. */
productionRoutes.post(
  '/:id/sub-batches',
  authorize(...PERMISSIONS.MANAGE_BATCHES),
  validate({ params: idParam, body: closeSubBatchBody }),
  productionController.closeSubBatch,
);

/** Swaps a fresh bag in for one that ran dry. */
productionRoutes.post(
  '/:id/sources',
  authorize(...PERMISSIONS.MANAGE_BATCHES),
  validate({ params: idParam, body: swapSourcesBody }),
  productionController.swapSources,
);

/**
 * A what-if over the shelf: several products and quantities, and whether the
 * components on hand cover the lot. POST because it takes a plan in the body;
 * it writes nothing, so anyone who can view batches may run it.
 */
productionRoutes.post(
  '/simulate',
  authorize(...PERMISSIONS.VIEW_BATCHES),
  validate({ body: simulateProductionBody }),
  productionController.simulate,
);

/**
 * Bridges a bag change: the spent bag's tail plus a top-up from its
 * replacement become one bag holding exactly one unit's worth.
 */
productionRoutes.post(
  '/:id/roll-over',
  authorize(...PERMISSIONS.MANAGE_BATCHES),
  validate({ params: idParam, body: rollOverBody }),
  productionController.rollOver,
);

productionRoutes.post(
  '/:id/end',
  authorize(...PERMISSIONS.MANAGE_BATCHES),
  validate({ params: idParam }),
  productionController.end,
);

productionRoutes.post(
  '/:id/cancel',
  authorize(...PERMISSIONS.MANAGE_BATCHES),
  validate({ params: idParam }),
  productionController.cancel,
);
