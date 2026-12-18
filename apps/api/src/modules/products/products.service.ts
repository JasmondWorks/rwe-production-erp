import type { Prisma, Product } from '@prisma/client';

import { prisma } from '../../shared/db/prisma.js';
import { ConflictError, NotFoundError } from '../../shared/errors/index.js';
import { pageMeta, type PageMeta } from '../../shared/http/respond.js';
import { CODE_PREFIX, issueCode } from '../../shared/utils/codes.js';
import { componentsService } from '../components/components.service.js';

import type {
  CreateProductBody,
  ListProductsQuery,
  ProductDetailResponse,
  ProductResponse,
  PutBomBody,
  UpdateProductBody,
} from '@erp/contracts/modules/products/dtos/index';
import { productsRepository, type BomRow } from './products.repository.js';

type ProductWithCount = Product & { _count: { bomItems: number } };

function toProductResponse(row: ProductWithCount): ProductResponse {
  return {
    id: row.id,
    sku: row.sku,
    name: row.name,
    description: row.description,
    model: row.model,
    pcbLabelText: row.pcbLabelText,
    isActive: row.isActive,
    bomItemCount: row._count.bomItems,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

/**
 * Units buildable from TOTAL stock across every bag — advisory only.
 *
 * A production run draws from one chosen bag per component, so the number a
 * run can actually reach is lower. The run's own requirements view is the
 * authoritative figure; this one answers "is it worth planning a run at all".
 */
function buildableUnits(bom: readonly BomRow[]): number | null {
  if (bom.length === 0) return null;
  return bom.reduce(
    (limit, line) => Math.min(limit, Math.floor(line.onHand / line.qtyPerUnit)),
    Number.POSITIVE_INFINITY,
  );
}

export const productsService = {
  async list(
    query: ListProductsQuery,
  ): Promise<{ products: ProductResponse[]; meta: PageMeta }> {
    const where: Prisma.ProductWhereInput = {
      ...(query.isActive === undefined ? {} : { isActive: query.isActive }),
      ...(query.model ? { model: query.model } : {}),
      ...(query.q
        ? {
            OR: [
              { sku: { contains: query.q, mode: 'insensitive' } },
              { name: { contains: query.q, mode: 'insensitive' } },
            ],
          }
        : {}),
    };

    const [rows, total] = await Promise.all([
      productsRepository.list(
        where,
        { [query.sort]: query.dir },
        (query.page - 1) * query.limit,
        query.limit,
      ),
      productsRepository.count(where),
    ]);

    return {
      products: rows.map(toProductResponse),
      meta: pageMeta(query.page, query.limit, total),
    };
  },

  async getDetail(id: string): Promise<ProductDetailResponse> {
    const product = await productsRepository.findById(id);
    if (!product) throw new NotFoundError('NOT_FOUND', 'No such product');

    const bom = await productsRepository.bomWithStock(id);

    return {
      ...toProductResponse({ ...product, _count: { bomItems: bom.length } }),
      bom: bom.map((line) => ({
        componentId: line.componentId,
        sku: line.sku,
        name: line.name,
        value: line.value,
        unit: line.unit,
        qtyPerUnit: line.qtyPerUnit,
        onHand: line.onHand,
        unitsAvailable: Math.floor(line.onHand / line.qtyPerUnit),
      })),
      buildableUnits: buildableUnits(bom),
    };
  },

  /** Every model in use, newest-filter-friendly — for the model filter and the create form's suggestions. */
  async models(): Promise<string[]> {
    const rows = await productsRepository.listModels();
    return rows.map((row) => row.model).filter((model): model is string => model !== null);
  },

  async create(input: CreateProductBody): Promise<ProductDetailResponse> {
    const product = await prisma.$transaction(async (tx) => {
      const sku = await issueCode(tx, CODE_PREFIX.PRODUCT);
      return productsRepository.insert(
        {
          sku,
          name: input.name,
          description: input.description ?? null,
          model: input.model ?? null,
          pcbLabelText: input.pcbLabelText ?? null,
        },
        tx,
      );
    });

    return this.getDetail(product.id);
  },

  async update(id: string, patch: UpdateProductBody): Promise<ProductDetailResponse> {
    const existing = await productsRepository.findById(id);
    if (!existing) throw new NotFoundError('NOT_FOUND', 'No such product');

    // A run in flight keeps its own BOM snapshot, but deactivating the product
    // under it would strand the run in every picker.
    if (patch.isActive === false && existing.isActive) {
      const openRuns = await productsRepository.countOpenRuns(id);
      if (openRuns > 0) {
        throw new ConflictError(
          'IN_USE',
          `${openRuns} draft or in-progress production run(s) use this product`,
        );
      }
    }

    await productsRepository.update(id, {
      // SKU is immutable after creation.
      ...(patch.name === undefined ? {} : { name: patch.name }),
      ...(patch.description === undefined ? {} : { description: patch.description }),
      ...(patch.model === undefined ? {} : { model: patch.model }),
      ...(patch.pcbLabelText === undefined ? {} : { pcbLabelText: patch.pcbLabelText }),
      ...(patch.isActive === undefined ? {} : { isActive: patch.isActive }),
    });

    return this.getDetail(id);
  },

  /**
   * Replaces the whole BOM in one transaction. Existing runs are unaffected —
   * each carries its own snapshot.
   */
  async replaceBom(id: string, input: PutBomBody): Promise<ProductDetailResponse> {
    const product = await productsRepository.findById(id);
    if (!product) throw new NotFoundError('NOT_FOUND', 'No such product');

    await componentsService.assertAllUsable(input.items.map((item) => item.componentId));

    await prisma.$transaction(async (tx) => {
      await productsRepository.replaceBom(id, input.items, tx);
    });

    return this.getDetail(id);
  },

  /** Throws unless the product exists, is active, and has a BOM. */
  async assertBuildable(
    id: string,
  ): Promise<{ product: Product; bom: BomRow[] }> {
    const product = await productsRepository.findById(id);
    if (!product) throw new NotFoundError('NOT_FOUND', 'No such product');
    if (!product.isActive) {
      throw new ConflictError('INACTIVE_REFERENCE', 'That product is deactivated');
    }

    const bom = await productsRepository.bomWithStock(id);
    if (bom.length === 0) {
      throw new ConflictError('BOM_EMPTY', 'This product has no BOM, so a run cannot start');
    }

    return { product, bom };
  },
};
