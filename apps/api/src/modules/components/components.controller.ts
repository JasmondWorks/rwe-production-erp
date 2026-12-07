import type { RequestHandler } from 'express';

import { created, ok } from '../../shared/http/respond.js';

import { componentsService } from './components.service.js';
import type {
  CreateComponentBody,
  ListComponentsQuery,
  UpdateComponentBody,
} from '@erp/contracts/modules/components/dtos/index';

export const componentsController = {
  list: (async (req, res) => {
    const { components, meta } = await componentsService.list(
      req.valid.query as ListComponentsQuery,
    );
    ok(res, components, meta);
  }) satisfies RequestHandler,

  getById: (async (req, res) => {
    const { id } = req.valid.params as { id: string };
    ok(res, { component: await componentsService.getById(id) });
  }) satisfies RequestHandler,

  create: (async (req, res) => {
    const component = await componentsService.create(req.valid.body as CreateComponentBody);
    created(res, { component });
  }) satisfies RequestHandler,

  update: (async (req, res) => {
    const { id } = req.valid.params as { id: string };
    const component = await componentsService.update(id, req.valid.body as UpdateComponentBody);
    ok(res, { component });
  }) satisfies RequestHandler,
};
