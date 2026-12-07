import { Router } from 'express';

import { validate } from '../../shared/http/validate.js';
import { authenticate } from '../../shared/middleware/authenticate.js';
import { authorize } from '../../shared/middleware/authorize.js';
import { passwordGate } from '../../shared/middleware/password-gate.js';
import { PERMISSIONS } from '../../shared/permissions.js';
import { idParam } from '../../shared/schemas.js';

import {
  createManufacturerBody,
  listManufacturersQuery,
  updateManufacturerBody,
} from './dtos/index.js';
import { manufacturersController } from './manufacturers.controller.js';

export const manufacturersRoutes = Router();

manufacturersRoutes.use(authenticate, passwordGate);

manufacturersRoutes.get(
  '/',
  authorize(...PERMISSIONS.VIEW_MANUFACTURERS),
  validate({ query: listManufacturersQuery }),
  manufacturersController.list,
);

manufacturersRoutes.post(
  '/',
  authorize(...PERMISSIONS.MANAGE_MANUFACTURERS),
  validate({ body: createManufacturerBody }),
  manufacturersController.create,
);

manufacturersRoutes.get(
  '/:id',
  authorize(...PERMISSIONS.VIEW_MANUFACTURERS),
  validate({ params: idParam }),
  manufacturersController.getById,
);

manufacturersRoutes.patch(
  '/:id',
  authorize(...PERMISSIONS.MANAGE_MANUFACTURERS),
  validate({ params: idParam, body: updateManufacturerBody }),
  manufacturersController.update,
);
