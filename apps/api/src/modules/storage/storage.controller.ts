import type { RequestHandler } from 'express';

import type { ListStorageQuery } from '@erp/contracts/modules/storage/dtos/index';

import { ok } from '../../shared/http/respond.js';

import { storageService } from './storage.service.js';

export const storageController = {
  list: (async (req, res) => {
    const { area } = req.valid.query as ListStorageQuery;
    ok(res, await storageService.list(area));
  }) satisfies RequestHandler,
};
