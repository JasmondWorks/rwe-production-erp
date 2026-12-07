import { z } from 'zod';

import {
  boolQuery,
  dt,
  id,
  nonEmptyObject,
  nonNegQty,
  optionalText,
  pageQuery,
  sku,
  sortDir,
  text,
} from '../../../shared/schemas.js';

/** SKU is absent from the update schema — it is immutable after creation. */
const componentFields = {
  categoryId: id,
  name: text(160),
  /** The electrical value or rating: "100nF", "10k", "STM32F103C8T6". */
  value: optionalText(80),
  packageType: optionalText(60),
  mpn: optionalText(80),
  description: optionalText(500),
  unit: z.string().trim().min(1).max(20),
  reorderLevel: nonNegQty,
};

export const createComponentBody = z
  .object({
    sku,
    ...componentFields,
    unit: componentFields.unit.default('pcs'),
    reorderLevel: componentFields.reorderLevel.default(0),
  })
  .strict();

export const updateComponentBody = z
  .object(componentFields)
  .partial()
  .extend({ isActive: z.boolean().optional() })
  .strict()
  .refine(nonEmptyObject, 'At least one field is required');

export const listComponentsQuery = pageQuery.extend({
  q: z.string().trim().max(100).optional(),
  categoryId: id.optional(),
  isActive: boolQuery.optional(),
  lowStock: boolQuery.optional(),
  sort: z.enum(['sku', 'name', 'onHand', 'createdAt']).default('sku'),
  dir: sortDir,
});

export const componentResponse = z.object({
  id,
  sku: z.string(),
  category: z.object({ id, name: z.string() }),
  name: z.string(),
  value: z.string().nullable(),
  packageType: z.string().nullable(),
  mpn: z.string().nullable(),
  description: z.string().nullable(),
  unit: z.string(),
  reorderLevel: z.number(),
  isActive: z.boolean(),
  /** Derived: the sum of qtyRemaining across this component's bags. */
  onHand: z.number(),
  /** Derived: how many bags still hold stock. */
  openBatchCount: z.number(),
  isLow: z.boolean(),
  createdAt: dt,
  updatedAt: dt,
});

export type CreateComponentBody = z.infer<typeof createComponentBody>;
export type UpdateComponentBody = z.infer<typeof updateComponentBody>;
export type ListComponentsQuery = z.infer<typeof listComponentsQuery>;
export type ComponentResponse = z.infer<typeof componentResponse>;
