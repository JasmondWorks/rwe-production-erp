import type { RequestHandler } from 'express';

import { ok } from '../../shared/http/respond.js';

import { traceService } from './trace.service.js';

export const traceController = {
  /** From a printed unit ID: what is in it, and who else has units from it. */
  subBatch: (async (req, res) => {
    const { code } = req.valid.params as { code: string };
    ok(res, await traceService.subBatch(code));
  }) satisfies RequestHandler,

  /** The recall query: from a bag to every affected unit and distributor. */
  componentBatch: (async (req, res) => {
    const { code } = req.valid.params as { code: string };
    ok(res, await traceService.componentBatch(code));
  }) satisfies RequestHandler,

  manufacturer: (async (req, res) => {
    const { id } = req.valid.params as { id: string };
    ok(res, await traceService.party('MANUFACTURER', id));
  }) satisfies RequestHandler,

  supplier: (async (req, res) => {
    const { id } = req.valid.params as { id: string };
    ok(res, await traceService.party('SUPPLIER', id));
  }) satisfies RequestHandler,
};
