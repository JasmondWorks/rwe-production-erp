import type { NextFunction, Request, Response } from 'express';

import { ok } from '../../shared/http/respond.js';

import { partsLookupService } from './parts-lookup.service.js';
import type { SearchPartsQuery } from '@erp/contracts/modules/parts-lookup/dtos/index';

export const partsLookupController = {
  /** Whether the feature is switched on, so the UI can hide it when not. */
  status(_req: Request, res: Response): void {
    ok(res, { configured: partsLookupService.isConfigured() });
  },

  async search(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { q } = req.valid.query as SearchPartsQuery;
      ok(res, { parts: await partsLookupService.search(q) });
    } catch (error) {
      next(error);
    }
  },
};
