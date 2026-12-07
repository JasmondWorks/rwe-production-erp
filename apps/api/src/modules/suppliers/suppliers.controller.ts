import type { RequestHandler } from 'express';

import { created, ok } from '../../shared/http/respond.js';

import type {
  CreateSupplierBody,
  ListPartiesQuery,
  UpdateSupplierBody,
} from '@erp/contracts/modules/suppliers/dtos/index';
import { suppliersService } from './suppliers.service.js';

export const suppliersController = {
  list: (async (req, res) => {
    const { suppliers, meta } = await suppliersService.list(
      req.valid.query as ListPartiesQuery,
    );
    ok(res, suppliers, meta);
  }) satisfies RequestHandler,

  getById: (async (req, res) => {
    const { id } = req.valid.params as { id: string };
    ok(res, { supplier: await suppliersService.getById(id) });
  }) satisfies RequestHandler,

  create: (async (req, res) => {
    const supplier = await suppliersService.create(req.valid.body as CreateSupplierBody);
    created(res, { supplier });
  }) satisfies RequestHandler,

  update: (async (req, res) => {
    const { id } = req.valid.params as { id: string };
    const supplier = await suppliersService.update(id, req.valid.body as UpdateSupplierBody);
    ok(res, { supplier });
  }) satisfies RequestHandler,
};
