import { z } from 'zod';

import {
  boolQuery,
  dt,
  id,
  isNestedPlacement,
  nonEmptyObject,
  nonNegQty,
  optionalText,
  pageQuery,
  placementFields,
  placementResponse,
  placementRule,
  sku,
  sortDir,
  text,
} from '../../../shared/schemas.js';

export const mountingType = z.enum(['THROUGH_HOLE', 'SMT']);

/**
 * Values for the category's own fields, keyed by field key. Which keys are
 * allowed, and which are required, depends on the category, so the API checks
 * them against it rather than this schema.
 */
const attributes = z.record(z.string(), z.string().trim().max(120));

/** SKU is absent from the update schema — it is immutable after creation. */
const componentFields = {
  categoryId: id,
  name: text(160),
  /** The electrical value or rating: "100nF", "10k", "STM32F103C8T6". */
  value: optionalText(80),
  packageType: optionalText(60),
  mountingType: mountingType.nullable().optional(),
  mpn: optionalText(80),
  attributes: attributes.optional(),
  /** Where it sits ready to use in the assembly hall. One component per bin. */
  ...placementFields,
  description: optionalText(500),
  unit: z.string().trim().min(1).max(20),
  reorderLevel: nonNegQty,
};

export const createComponentBody = z
  .object({
    /** Omitted to have one generated from the category, value and package. */
    sku: sku.optional(),
    ...componentFields,
    unit: componentFields.unit.default('pcs'),
    reorderLevel: componentFields.reorderLevel.default(0),
  })
  .strict()
  .refine(isNestedPlacement, placementRule);

export const updateComponentBody = z
  .object(componentFields)
  .partial()
  .extend({ isActive: z.boolean().optional() })
  .strict()
  .refine(nonEmptyObject, 'At least one field is required')
  .refine(isNestedPlacement, placementRule);

export const listComponentsQuery = pageQuery.extend({
  q: z.string().trim().max(100).optional(),
  categoryId: id.optional(),
  isActive: boolQuery.optional(),
  /** false narrows the list to what this site added itself. */
  isSystem: boolQuery.optional(),
  /**
   * true hides catalogue entries this site has never touched: a component
   * counts as in use once it holds stock, was added here, has been given a
   * place in the assembly hall, or an active product's BOM names it.
   *
   * The seeded catalogue is ~950 components, so an unfiltered list is a
   * reference work rather than a stock list. This is what makes the default
   * view "what we actually handle".
   */
  inUse: boolQuery.optional(),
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
  mountingType: mountingType.nullable(),
  mpn: z.string().nullable(),
  attributes: z.record(z.string(), z.string()),
  ...placementResponse,
  description: z.string().nullable(),
  unit: z.string(),
  reorderLevel: z.number(),
  /**
   * Part of the seeded catalogue: identity is read-only and it cannot be
   * deactivated. Placement, MPN, description and reorder level stay editable.
   */
  isSystem: z.boolean(),
  isActive: z.boolean(),
  /** Derived: the sum of qtyRemaining across this component's batches. */
  onHand: z.number(),
  /** Derived: how many batches still hold stock. */
  openBatchCount: z.number(),
  isLow: z.boolean(),
  createdAt: dt,
  updatedAt: dt,
});

export type MountingType = z.infer<typeof mountingType>;
export type CreateComponentBody = z.infer<typeof createComponentBody>;
export type UpdateComponentBody = z.infer<typeof updateComponentBody>;
export type ListComponentsQuery = z.infer<typeof listComponentsQuery>;
export type ComponentResponse = z.infer<typeof componentResponse>;
