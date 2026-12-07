import type { RequestHandler } from 'express';

import { created, ok } from '../../shared/http/respond.js';

import type {
  CreateDistributorBody,
  ListPartiesQuery,
  UpdateDistributorBody,
} from '@erp/contracts/modules/distributors/dtos/index';
import { distributorsService } from './distributors.service.js';

export const distributorsController = {
  list: (async (req, res) => {
    const { distributors, meta } = await distributorsService.list(
      req.valid.query as ListPartiesQuery,
    );
    ok(res, distributors, meta);
  }) satisfies RequestHandler,

  getById: (async (req, res) => {
    const { id } = req.valid.params as { id: string };
    ok(res, { distributor: await distributorsService.getById(id) });
  }) satisfies RequestHandler,

  create: (async (req, res) => {
    const distributor = await distributorsService.create(
      req.valid.body as CreateDistributorBody,
    );
    created(res, { distributor });
  }) satisfies RequestHandler,

  update: (async (req, res) => {
    const { id } = req.valid.params as { id: string };
    const distributor = await distributorsService.update(
      id,
      req.valid.body as UpdateDistributorBody,
    );
    ok(res, { distributor });
  }) satisfies RequestHandler,
};
