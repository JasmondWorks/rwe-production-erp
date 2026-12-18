import type { RequestHandler } from 'express';

import { created, ok } from '../../shared/http/respond.js';

import type {
  CreateProductBody,
  ListProductsQuery,
  PutBomBody,
  UpdateProductBody,
} from '@erp/contracts/modules/products/dtos/index';
import { productsService } from './products.service.js';

export const productsController = {
  list: (async (req, res) => {
    const { products, meta } = await productsService.list(
      req.valid.query as ListProductsQuery,
    );
    ok(res, products, meta);
  }) satisfies RequestHandler,

  getById: (async (req, res) => {
    const { id } = req.valid.params as { id: string };
    ok(res, { product: await productsService.getDetail(id) });
  }) satisfies RequestHandler,

  listBaseOptions: (async (_req, res) => {
    ok(res, { products: await productsService.baseOptions() });
  }) satisfies RequestHandler,

  create: (async (req, res) => {
    const product = await productsService.create(req.valid.body as CreateProductBody);
    created(res, { product });
  }) satisfies RequestHandler,

  update: (async (req, res) => {
    const { id } = req.valid.params as { id: string };
    const product = await productsService.update(id, req.valid.body as UpdateProductBody);
    ok(res, { product });
  }) satisfies RequestHandler,

  replaceBom: (async (req, res) => {
    const { id } = req.valid.params as { id: string };
    const product = await productsService.replaceBom(id, req.valid.body as PutBomBody);
    ok(res, { product });
  }) satisfies RequestHandler,
};
