import { Router } from 'express';

import { validate } from '../../shared/http/validate.js';
import { authenticate } from '../../shared/middleware/authenticate.js';
import { authorize } from '../../shared/middleware/authorize.js';
import { passwordGate } from '../../shared/middleware/password-gate.js';
import { PERMISSIONS } from '../../shared/permissions.js';
import { idParam } from '../../shared/schemas.js';

import { componentsController } from './components.controller.js';
import {
  createComponentBody,
  listComponentsQuery,
  updateComponentBody,
} from './dtos/index.js';

export const componentsRoutes = Router();

componentsRoutes.use(authenticate, passwordGate);

componentsRoutes.get(
  '/',
  authorize(...PERMISSIONS.VIEW_COMPONENTS),
  validate({ query: listComponentsQuery }),
  componentsController.list,
);

componentsRoutes.post(
  '/',
  authorize(...PERMISSIONS.MANAGE_COMPONENTS),
  validate({ body: createComponentBody }),
  componentsController.create,
);

componentsRoutes.get(
  '/:id',
  authorize(...PERMISSIONS.VIEW_COMPONENTS),
  validate({ params: idParam }),
  componentsController.getById,
);

componentsRoutes.patch(
  '/:id',
  authorize(...PERMISSIONS.MANAGE_COMPONENTS),
  validate({ params: idParam, body: updateComponentBody }),
  componentsController.update,
);
