import type { RequestHandler } from 'express';

import { created, ok } from '../../shared/http/respond.js';

import { componentBatchesService } from './component-batches.service.js';
import type {
  AdjustBatchBody,
  ListComponentBatchesQuery,
  ReceiveShipmentBody,
  UpdateComponentBatchBody,
} from '@erp/contracts/modules/component-batches/dtos/index';

export const componentBatchesController = {
  list: (async (req, res) => {
    const { batches, meta } = await componentBatchesService.list(
      req.valid.query as ListComponentBatchesQuery,
    );
    ok(res, batches, meta);
  }) satisfies RequestHandler,

  /** Receiving a shipment. 201 — the labels are printed from the body. */
  receive: (async (req, res) => {
    const shipment = await componentBatchesService.receive(
      req.valid.body as ReceiveShipmentBody,
      req.user!,
    );
    created(res, { shipment });
  }) satisfies RequestHandler,

  update: (async (req, res) => {
    const { id } = req.valid.params as { id: string };
    const batch = await componentBatchesService.update(
      id,
      req.valid.body as UpdateComponentBatchBody,
    );
    ok(res, { batch });
  }) satisfies RequestHandler,

  getById: (async (req, res) => {
    const { id } = req.valid.params as { id: string };
    ok(res, { batch: await componentBatchesService.getById(id) });
  }) satisfies RequestHandler,

  /** Scanning or typing the code printed on a bag. */
  getByCode: (async (req, res) => {
    const { code } = req.valid.params as { code: string };
    ok(res, { batch: await componentBatchesService.getByCode(code) });
  }) satisfies RequestHandler,

  adjust: (async (req, res) => {
    const { id } = req.valid.params as { id: string };
    const batch = await componentBatchesService.adjust(
      id,
      req.valid.body as AdjustBatchBody,
      req.user!,
    );
    ok(res, { batch });
  }) satisfies RequestHandler,
};
