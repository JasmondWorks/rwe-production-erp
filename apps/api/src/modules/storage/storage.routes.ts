import { Router } from 'express';

import { listStorageQuery } from '@erp/contracts/modules/storage/dtos/index';
import { PERMISSIONS } from '@erp/contracts/shared/permissions';

import { validate } from '../../shared/http/validate.js';
import { authenticate } from '../../shared/middleware/authenticate.js';
import { authorize } from '../../shared/middleware/authorize.js';
import { passwordGate } from '../../shared/middleware/password-gate.js';

import { storageController } from './storage.controller.js';

export const storageRoutes = Router();

storageRoutes.use(authenticate, passwordGate);

/** The racks in one area, each with its locations and bins. */
storageRoutes.get(
  '/',
  authorize(...PERMISSIONS.VIEW_STOCK),
  validate({ query: listStorageQuery }),
  storageController.list,
);
