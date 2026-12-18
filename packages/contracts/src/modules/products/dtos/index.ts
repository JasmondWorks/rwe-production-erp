import { z } from 'zod';

import {
  boolQuery,
  dt,
  id,
  nonEmptyObject,
  optionalText,
  pageQuery,
  qty,
  sortDir,
  text,
  uniqueBy,
} from '../../../shared/schemas.js';

/** SKU is a server-issued code (PR-2026-0007), not user input. */
export const createProductBody = z
  .object({
    name: text(160),
    description: optionalText(500),
    /**
     * One level only: a variant names its base at creation and that's fixed
     * for its lifetime, so lineage never changes underneath a run that
     * already picked it. The base itself must have no base of its own —
     * checked in the service, since that needs a lookup.
     */
    baseProductId: id.optional(),
    /** What is printed on the finished board's own label — optional. */
    pcbLabelText: optionalText(500),
  })
  .strict();

export const updateProductBody = z
  .object({
    name: text(160).optional(),
    description: optionalText(500),
    pcbLabelText: optionalText(500),
    isActive: z.boolean().optional(),
  })
  .strict()
  .refine(nonEmptyObject, 'At least one field is required');

export const listProductsQuery = pageQuery.extend({
  q: z.string().trim().max(100).optional(),
  isActive: boolQuery.optional(),
  /**
   * 'base' shows only products with no base of their own — the catalogue
   * view. A specific `baseProductId` overrides this to show one base's
   * variants instead, regardless of scope.
   */
  scope: z.enum(['all', 'base']).default('all'),
  baseProductId: id.optional(),
  sort: z.enum(['sku', 'name', 'createdAt']).default('sku'),
  dir: sortDir,
});

/** PUT replaces the whole BOM in one transaction. An empty array clears it. */
export const putBomBody = z
  .object({
    items: z
      .array(z.object({ componentId: id, qtyPerUnit: qty }).strict())
      .max(500)
      .refine(
        uniqueBy((item: { componentId: string }) => item.componentId),
        'A component can appear only once',
      ),
  })
  .strict();

export const productResponse = z.object({
  id,
  sku: z.string(),
  name: z.string(),
  description: z.string().nullable(),
  pcbLabelText: z.string().nullable(),
  isActive: z.boolean(),
  bomItemCount: z.number(),
  baseProductId: id.nullable(),
  baseProductSku: z.string().nullable(),
  createdAt: dt,
  updatedAt: dt,
});

export const productBaseOption = z.object({ id, sku: z.string(), name: z.string() });

export const productDetailResponse = productResponse.extend({
  bom: z.array(
    z.object({
      componentId: id,
      sku: z.string(),
      name: z.string(),
      value: z.string().nullable(),
      unit: z.string(),
      qtyPerUnit: z.number(),
      onHand: z.number(),
      /** Units buildable from this component alone: floor(onHand / qtyPerUnit). */
      unitsAvailable: z.number(),
    }),
  ),
  /**
   * Units buildable from total stock across all bags — advisory only. A run
   * draws from ONE chosen bag per component, so the figure a run can actually
   * achieve is lower and comes from the run's own requirements view.
   */
  buildableUnits: z.number().nullable(),
});

export type CreateProductBody = z.infer<typeof createProductBody>;
export type UpdateProductBody = z.infer<typeof updateProductBody>;
export type ListProductsQuery = z.infer<typeof listProductsQuery>;
export type PutBomBody = z.infer<typeof putBomBody>;
export type ProductResponse = z.infer<typeof productResponse>;
export type ProductDetailResponse = z.infer<typeof productDetailResponse>;
export type ProductBaseOption = z.infer<typeof productBaseOption>;
