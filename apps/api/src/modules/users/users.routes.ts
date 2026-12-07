import { Router } from 'express';

import { validate } from '../../shared/http/validate.js';
import { authenticate } from '../../shared/middleware/authenticate.js';
import { authorize } from '../../shared/middleware/authorize.js';
import { passwordGate } from '../../shared/middleware/password-gate.js';
import { PERMISSIONS } from '@erp/contracts/shared/permissions';
import { idParam } from '@erp/contracts/shared/schemas';

import { usersController } from './users.controller.js';
import { createUserBody, listUsersQuery, updateUserBody } from '@erp/contracts/modules/users/dtos/index';

export const usersRoutes = Router();

usersRoutes.use(authenticate, passwordGate, authorize(...PERMISSIONS.MANAGE_USERS));

usersRoutes.get('/', validate({ query: listUsersQuery }), usersController.list);
usersRoutes.post('/', validate({ body: createUserBody }), usersController.create);
usersRoutes.get('/:id', validate({ params: idParam }), usersController.getById);
usersRoutes.patch(
  '/:id',
  validate({ params: idParam, body: updateUserBody }),
  usersController.update,
);
usersRoutes.post(
  '/:id/reset-password',
  validate({ params: idParam }),
  usersController.resetPassword,
);
