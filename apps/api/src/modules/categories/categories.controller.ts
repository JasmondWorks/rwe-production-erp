import type { RequestHandler } from 'express';

import { created, ok } from '../../shared/http/respond.js';

import { categoriesService } from './categories.service.js';
import type {
  CreateCategoryBody,
  ListCategoriesQuery,
  UpdateCategoryBody,
} from '@erp/contracts/modules/categories/dtos/index';

export const categoriesController = {
  list: (async (req, res) => {
    const { categories, meta } = await categoriesService.list(
      req.valid.query as ListCategoriesQuery,
    );
    ok(res, categories, meta);
  }) satisfies RequestHandler,

  create: (async (req, res) => {
    const category = await categoriesService.create(req.valid.body as CreateCategoryBody);
    created(res, { category });
  }) satisfies RequestHandler,

  update: (async (req, res) => {
    const { id } = req.valid.params as { id: string };
    const category = await categoriesService.update(id, req.valid.body as UpdateCategoryBody);
    ok(res, { category });
  }) satisfies RequestHandler,
};
