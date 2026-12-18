import { Router } from 'express';

import { validate } from '../../shared/http/validate.js';
import { authenticate } from '../../shared/middleware/authenticate.js';
import { authorize } from '../../shared/middleware/authorize.js';
import { passwordGate } from '../../shared/middleware/password-gate.js';
import { PERMISSIONS } from '@erp/contracts/shared/permissions';
import { idParam } from '@erp/contracts/shared/schemas';

import {
  createProductBody,
  listProductsQuery,
  putBomBody,
  updateProductBody,
} from '@erp/contracts/modules/products/dtos/index';
import { productsController } from './products.controller.js';

export const productsRoutes = Router();

productsRoutes.use(authenticate, passwordGate);

productsRoutes.get(
  '/',
  authorize(...PERMISSIONS.VIEW_PRODUCTS),
  validate({ query: listProductsQuery }),
  productsController.list,
);

productsRoutes.post(
  '/',
  authorize(...PERMISSIONS.MANAGE_PRODUCTS),
  validate({ body: createProductBody }),
  productsController.create,
);

// Must come before /:id or "base-options" would be read as an id.
productsRoutes.get(
  '/base-options',
  authorize(...PERMISSIONS.MANAGE_PRODUCTS),
  productsController.listBaseOptions,
);

productsRoutes.get(
  '/:id',
  authorize(...PERMISSIONS.VIEW_PRODUCTS),
  validate({ params: idParam }),
  productsController.getById,
);

productsRoutes.patch(
  '/:id',
  authorize(...PERMISSIONS.MANAGE_PRODUCTS),
  validate({ params: idParam, body: updateProductBody }),
  productsController.update,
);

// PUT replaces the whole BOM; an empty items array clears it.
productsRoutes.put(
  '/:id/bom',
  authorize(...PERMISSIONS.MANAGE_PRODUCTS),
  validate({ params: idParam, body: putBomBody }),
  productsController.replaceBom,
);
