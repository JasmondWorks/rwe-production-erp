import type { RequestHandler } from 'express';

import { created, ok } from '../../shared/http/respond.js';

import { deliveriesService } from './deliveries.service.js';
import type { CreateDeliveryBody, ListDeliveriesQuery } from '@erp/contracts/modules/deliveries/dtos/index';

export const deliveriesController = {
  list: (async (req, res) => {
    const { deliveries, meta } = await deliveriesService.list(
      req.valid.query as ListDeliveriesQuery,
    );
    ok(res, deliveries, meta);
  }) satisfies RequestHandler,

  getById: (async (req, res) => {
    const { id } = req.valid.params as { id: string };
    ok(res, { delivery: await deliveriesService.getDetail(id) });
  }) satisfies RequestHandler,

  create: (async (req, res) => {
    const delivery = await deliveriesService.create(
      req.valid.body as CreateDeliveryBody,
      req.user!,
    );
    created(res, { delivery });
  }) satisfies RequestHandler,
};
