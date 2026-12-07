import { Router } from 'express';

import { validate } from '../../shared/http/validate.js';
import { authenticate } from '../../shared/middleware/authenticate.js';
import { authorize } from '../../shared/middleware/authorize.js';
import { passwordGate } from '../../shared/middleware/password-gate.js';
import { PERMISSIONS } from '@erp/contracts/shared/permissions';
import { idParam } from '@erp/contracts/shared/schemas';

import {
  createShipmentBody,
  finishedStockQuery,
  listShipmentsQuery,
} from '@erp/contracts/modules/shipments/dtos/index';
import { shipmentsController } from './shipments.controller.js';

export const shipmentsRoutes = Router();

shipmentsRoutes.use(authenticate, passwordGate);

// Shipments are immutable — no PATCH, no DELETE. A correction is a finished
// stock adjustment, which keeps the ledger honest.
shipmentsRoutes.get(
  '/',
  authorize(...PERMISSIONS.VIEW_SHIPMENTS),
  validate({ query: listShipmentsQuery }),
  shipmentsController.list,
);

shipmentsRoutes.post(
  '/',
  authorize(...PERMISSIONS.CREATE_SHIPMENTS),
  validate({ body: createShipmentBody }),
  shipmentsController.create,
);

// Before /:id so "finished-stock" is not read as an id.
shipmentsRoutes.get(
  '/finished-stock',
  authorize(...PERMISSIONS.VIEW_STOCK),
  validate({ query: finishedStockQuery }),
  shipmentsController.finishedStock,
);

shipmentsRoutes.get(
  '/:id',
  authorize(...PERMISSIONS.VIEW_SHIPMENTS),
  validate({ params: idParam }),
  shipmentsController.getById,
);
