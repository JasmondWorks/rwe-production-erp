import { Router } from 'express';

import { validate } from '../../shared/http/validate.js';
import { authenticate } from '../../shared/middleware/authenticate.js';
import { authorize } from '../../shared/middleware/authorize.js';
import { passwordGate } from '../../shared/middleware/password-gate.js';
import { PERMISSIONS } from '@erp/contracts/shared/permissions';

import { partsLookupController } from './parts-lookup.controller.js';
import { searchPartsQuery } from '@erp/contracts/modules/parts-lookup/dtos/index';

export const partsLookupRoutes = Router();

partsLookupRoutes.use(authenticate, passwordGate);

/**
 * Gated on MANAGE_COMPONENTS rather than VIEW: looking a part up is a step in
 * creating one, and every call spends from a shared daily quota, so it is not
 * something a read-only account should be able to drain.
 */
partsLookupRoutes.get(
  '/status',
  authorize(...PERMISSIONS.MANAGE_COMPONENTS),
  partsLookupController.status,
);

partsLookupRoutes.get(
  '/search',
  authorize(...PERMISSIONS.MANAGE_COMPONENTS),
  validate({ query: searchPartsQuery }),
  partsLookupController.search,
);
