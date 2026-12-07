import { z } from 'zod';

import {
  boolQuery,
  dt,
  id,
  nonEmptyObject,
  optionalText,
  pageQuery,
  sortDir,
  text,
} from '../../../shared/schemas.js';

export const createCategoryBody = z
  .object({ name: text(120), description: optionalText(500) })
  .strict();

export const updateCategoryBody = z
  .object({
    name: text(120).optional(),
    description: optionalText(500),
    isActive: z.boolean().optional(),
  })
  .strict()
  .refine(nonEmptyObject, 'At least one field is required');

export const listCategoriesQuery = pageQuery.extend({
  q: z.string().trim().max(100).optional(),
  isActive: boolQuery.optional(),
  sort: z.enum(['name', 'createdAt']).default('name'),
  dir: sortDir,
});

export const categoryResponse = z.object({
  id,
  name: z.string(),
  description: z.string().nullable(),
  isActive: z.boolean(),
  /** How many components sit under this category. */
  componentCount: z.number(),
  createdAt: dt,
  updatedAt: dt,
});

export type CreateCategoryBody = z.infer<typeof createCategoryBody>;
export type UpdateCategoryBody = z.infer<typeof updateCategoryBody>;
export type ListCategoriesQuery = z.infer<typeof listCategoriesQuery>;
export type CategoryResponse = z.infer<typeof categoryResponse>;
