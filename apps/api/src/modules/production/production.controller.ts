import type { RequestHandler } from 'express';

import { created, ok } from '../../shared/http/respond.js';

import type {
  CloseSubBatchBody,
  ListProductionQuery,
  StartProductionBody,
  RollOverBody,
  SimulateProductionBody,
  SwapSourcesBody,
} from '@erp/contracts/modules/production/dtos/index';
import { productionService } from './production.service.js';

export const productionController = {
  list: (async (req, res) => {
    const { runs, meta } = await productionService.list(
      req.valid.query as ListProductionQuery,
    );
    ok(res, runs, meta);
  }) satisfies RequestHandler,

  getById: (async (req, res) => {
    const { id } = req.valid.params as { id: string };
    ok(res, { run: await productionService.getDetail(id) });
  }) satisfies RequestHandler,

  start: (async (req, res) => {
    const run = await productionService.start(
      req.valid.body as StartProductionBody,
      req.user!,
    );
    created(res, { run });
  }) satisfies RequestHandler,

  closeSubBatch: (async (req, res) => {
    const { id } = req.valid.params as { id: string };
    const run = await productionService.closeSubBatch(
      id,
      req.valid.body as CloseSubBatchBody,
      req.user!,
    );
    ok(res, { run });
  }) satisfies RequestHandler,

  swapSources: (async (req, res) => {
    const { id } = req.valid.params as { id: string };
    const run = await productionService.swapSources(
      id,
      req.valid.body as SwapSourcesBody,
      req.user!,
    );
    ok(res, { run });
  }) satisfies RequestHandler,

  simulate: (async (req, res) => {
    const simulation = await productionService.simulate(
      req.valid.body as SimulateProductionBody,
    );
    ok(res, { simulation });
  }) satisfies RequestHandler,

  rollOver: (async (req, res) => {
    const { id } = req.valid.params as { id: string };
    const run = await productionService.rollOver(
      id,
      req.valid.body as RollOverBody,
      req.user!,
    );
    ok(res, { run });
  }) satisfies RequestHandler,

  end: (async (req, res) => {
    const { id } = req.valid.params as { id: string };
    ok(res, { run: await productionService.end(id, req.user!) });
  }) satisfies RequestHandler,

  cancel: (async (req, res) => {
    const { id } = req.valid.params as { id: string };
    ok(res, { run: await productionService.cancel(id, req.user!) });
  }) satisfies RequestHandler,
};
