import type { RequestHandler } from 'express';

import { created, ok } from '../../shared/http/respond.js';

import type {
  CreateManufacturerBody,
  ListManufacturersQuery,
  UpdateManufacturerBody,
} from '@erp/contracts/modules/manufacturers/dtos/index';
import { manufacturersService } from './manufacturers.service.js';

export const manufacturersController = {
  list: (async (req, res) => {
    const { manufacturers, meta } = await manufacturersService.list(
      req.valid.query as ListManufacturersQuery,
    );
    ok(res, manufacturers, meta);
  }) satisfies RequestHandler,

  getById: (async (req, res) => {
    const { id } = req.valid.params as { id: string };
    ok(res, { manufacturer: await manufacturersService.getById(id) });
  }) satisfies RequestHandler,

  create: (async (req, res) => {
    const manufacturer = await manufacturersService.create(
      req.valid.body as CreateManufacturerBody,
    );
    created(res, { manufacturer });
  }) satisfies RequestHandler,

  update: (async (req, res) => {
    const { id } = req.valid.params as { id: string };
    const manufacturer = await manufacturersService.update(
      id,
      req.valid.body as UpdateManufacturerBody,
    );
    ok(res, { manufacturer });
  }) satisfies RequestHandler,
};
