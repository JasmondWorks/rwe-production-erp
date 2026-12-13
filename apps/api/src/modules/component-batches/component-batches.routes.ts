import { Router } from 'express';

import { validate } from '../../shared/http/validate.js';
import { authenticate } from '../../shared/middleware/authenticate.js';
import { authorize } from '../../shared/middleware/authorize.js';
import { passwordGate } from '../../shared/middleware/password-gate.js';
import { PERMISSIONS } from '@erp/contracts/shared/permissions';
import { idParam } from '@erp/contracts/shared/schemas';

import { componentBatchesController } from './component-batches.controller.js';
import {
  adjustBatchBody,
  codeParam,
  listComponentBatchesQuery,
  receiveShipmentBody,
  updateComponentBatchBody,
} from '@erp/contracts/modules/component-batches/dtos/index';

export const componentBatchesRoutes = Router();

componentBatchesRoutes.use(authenticate, passwordGate);

// Everyone can read batches — production needs the picker, store needs the shelf.
componentBatchesRoutes.get(
  '/',
  authorize(...PERMISSIONS.VIEW_STOCK),
  validate({ query: listComponentBatchesQuery }),
  componentBatchesController.list,
);

// Receiving a shipment into inventory is the storekeeper's job.
componentBatchesRoutes.post(
  '/shipments',
  authorize(...PERMISSIONS.RECEIPTS),
  validate({ body: receiveShipmentBody }),
  componentBatchesController.receive,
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

// Moving a batch to another place in the store.
componentBatchesRoutes.patch(
  '/:id',
  authorize(...PERMISSIONS.RECEIPTS),
  validate({ params: idParam, body: updateComponentBatchBody }),
  componentBatchesController.update,
);

componentBatchesRoutes.post(
  '/:id/adjustments',
  authorize(...PERMISSIONS.COMPONENT_ADJUSTMENTS),
  validate({ params: idParam, body: adjustBatchBody }),
  componentBatchesController.adjust,
);
