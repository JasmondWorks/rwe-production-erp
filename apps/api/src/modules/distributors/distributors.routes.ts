import { Router } from 'express';

import { validate } from '../../shared/http/validate.js';
import { authenticate } from '../../shared/middleware/authenticate.js';
import { authorize } from '../../shared/middleware/authorize.js';
import { passwordGate } from '../../shared/middleware/password-gate.js';
import { PERMISSIONS } from '@erp/contracts/shared/permissions';
import { idParam } from '@erp/contracts/shared/schemas';

import {
  createDistributorBody,
  listPartiesQuery,
  updateDistributorBody,
} from '@erp/contracts/modules/distributors/dtos/index';
import { distributorsController } from './distributors.controller.js';

export const distributorsRoutes = Router();

distributorsRoutes.use(authenticate, passwordGate);

distributorsRoutes.get(
  '/',
  authorize(...PERMISSIONS.VIEW_DISTRIBUTORS),
  validate({ query: listPartiesQuery }),
  distributorsController.list,
);

distributorsRoutes.post(
  '/',
  authorize(...PERMISSIONS.MANAGE_DISTRIBUTORS),
  validate({ body: createDistributorBody }),
  distributorsController.create,
);

distributorsRoutes.get(
  '/:id',
  authorize(...PERMISSIONS.VIEW_DISTRIBUTORS),
  validate({ params: idParam }),
  distributorsController.getById,
);

distributorsRoutes.patch(
  '/:id',
  authorize(...PERMISSIONS.MANAGE_DISTRIBUTORS),
  validate({ params: idParam, body: updateDistributorBody }),
  distributorsController.update,
);
