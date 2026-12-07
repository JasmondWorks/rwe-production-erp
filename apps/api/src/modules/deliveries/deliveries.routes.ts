import { Router } from 'express';

import { validate } from '../../shared/http/validate.js';
import { authenticate } from '../../shared/middleware/authenticate.js';
import { authorize } from '../../shared/middleware/authorize.js';
import { passwordGate } from '../../shared/middleware/password-gate.js';
import { PERMISSIONS } from '@erp/contracts/shared/permissions';
import { idParam } from '@erp/contracts/shared/schemas';

import { deliveriesController } from './deliveries.controller.js';
import { createDeliveryBody, listDeliveriesQuery } from '@erp/contracts/modules/deliveries/dtos/index';

export const deliveriesRoutes = Router();

deliveriesRoutes.use(authenticate, passwordGate);

// Deliveries are immutable — there is no PATCH or DELETE. A mistake is
// corrected with an adjustment against the bag, which keeps the ledger honest.
deliveriesRoutes.get(
  '/',
  authorize(...PERMISSIONS.RECEIPTS),
  validate({ query: listDeliveriesQuery }),
  deliveriesController.list,
);

deliveriesRoutes.post(
  '/',
  authorize(...PERMISSIONS.RECEIPTS),
  validate({ body: createDeliveryBody }),
  deliveriesController.create,
);

deliveriesRoutes.get(
  '/:id',
  authorize(...PERMISSIONS.RECEIPTS),
  validate({ params: idParam }),
  deliveriesController.getById,
);
