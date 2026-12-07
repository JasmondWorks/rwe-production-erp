import { Router } from 'express';

import { validate } from '../../shared/http/validate.js';
import { authenticate } from '../../shared/middleware/authenticate.js';
import { authorize } from '../../shared/middleware/authorize.js';
import { passwordGate } from '../../shared/middleware/password-gate.js';
import { PERMISSIONS } from '@erp/contracts/shared/permissions';
import { idParam } from '@erp/contracts/shared/schemas';

import { categoriesController } from './categories.controller.js';
import { createCategoryBody, listCategoriesQuery, updateCategoryBody } from '@erp/contracts/modules/categories/dtos/index';

export const categoriesRoutes = Router();

categoriesRoutes.use(authenticate, passwordGate);

categoriesRoutes.get(
  '/',
  authorize(...PERMISSIONS.VIEW_CATEGORIES),
  validate({ query: listCategoriesQuery }),
  categoriesController.list,
);

categoriesRoutes.post(
  '/',
  authorize(...PERMISSIONS.MANAGE_CATEGORIES),
  validate({ body: createCategoryBody }),
  categoriesController.create,
);

categoriesRoutes.patch(
  '/:id',
  authorize(...PERMISSIONS.MANAGE_CATEGORIES),
  validate({ params: idParam, body: updateCategoryBody }),
  categoriesController.update,
);
