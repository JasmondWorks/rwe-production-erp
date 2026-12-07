import { Router } from 'express';

import { validate } from '../../shared/http/validate.js';
import { authenticate } from '../../shared/middleware/authenticate.js';
import { authorize } from '../../shared/middleware/authorize.js';
import { passwordGate } from '../../shared/middleware/password-gate.js';
import { PERMISSIONS } from '@erp/contracts/shared/permissions';
import { idParam } from '@erp/contracts/shared/schemas';

import {
  createSupplierBody,
  listPartiesQuery,
  updateSupplierBody,
} from '@erp/contracts/modules/suppliers/dtos/index';
import { suppliersController } from './suppliers.controller.js';

export const suppliersRoutes = Router();

suppliersRoutes.use(authenticate, passwordGate);

suppliersRoutes.get(
  '/',
  authorize(...PERMISSIONS.VIEW_SUPPLIERS),
  validate({ query: listPartiesQuery }),
  suppliersController.list,
);

suppliersRoutes.post(
  '/',
  authorize(...PERMISSIONS.MANAGE_SUPPLIERS),
  validate({ body: createSupplierBody }),
  suppliersController.create,
);

suppliersRoutes.get(
  '/:id',
  authorize(...PERMISSIONS.VIEW_SUPPLIERS),
  validate({ params: idParam }),
  suppliersController.getById,
);

suppliersRoutes.patch(
  '/:id',
  authorize(...PERMISSIONS.MANAGE_SUPPLIERS),
  validate({ params: idParam, body: updateSupplierBody }),
  suppliersController.update,
);
