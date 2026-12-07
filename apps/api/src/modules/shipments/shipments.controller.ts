import type { RequestHandler } from 'express';

import { created, ok } from '../../shared/http/respond.js';

import type {
  CreateShipmentBody,
  FinishedStockQuery,
  ListShipmentsQuery,
} from '@erp/contracts/modules/shipments/dtos/index';
import { shipmentsService } from './shipments.service.js';

export const shipmentsController = {
  list: (async (req, res) => {
    const { shipments, meta } = await shipmentsService.list(
      req.valid.query as ListShipmentsQuery,
    );
    ok(res, shipments, meta);
  }) satisfies RequestHandler,

  getById: (async (req, res) => {
    const { id } = req.valid.params as { id: string };
    ok(res, { shipment: await shipmentsService.getDetail(id) });
  }) satisfies RequestHandler,

  create: (async (req, res) => {
    const shipment = await shipmentsService.create(
      req.valid.body as CreateShipmentBody,
      req.user!,
    );
    created(res, { shipment });
  }) satisfies RequestHandler,

  finishedStock: (async (req, res) => {
    const { rows, meta } = await shipmentsService.finishedStock(
      req.valid.query as FinishedStockQuery,
    );
    ok(res, rows, meta);
  }) satisfies RequestHandler,
};
