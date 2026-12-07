import { z } from 'zod';

import {
  boolQuery,
  dt,
  email,
  id,
  nonEmptyObject,
  optionalText,
  pageQuery,
  sortDir,
  text,
} from '../../../shared/schemas.js';

const manufacturerFields = {
  name: text(160),
  website: z.string().trim().url().max(300).optional(),
  contactName: optionalText(120),
  email: email.optional(),
  phone: z.string().trim().max(40).optional(),
  notes: optionalText(1000),
};

export const createManufacturerBody = z.object(manufacturerFields).strict();

export const updateManufacturerBody = z
  .object(manufacturerFields)
  .partial()
  .extend({ isActive: z.boolean().optional() })
  .strict()
  .refine(nonEmptyObject, 'At least one field is required');

export const listManufacturersQuery = pageQuery.extend({
  q: z.string().trim().max(100).optional(),
  isActive: boolQuery.optional(),
  sort: z.enum(['name', 'createdAt']).default('name'),
  dir: sortDir,
});

export const manufacturerResponse = z.object({
  id,
  name: z.string(),
  website: z.string().nullable(),
  contactName: z.string().nullable(),
  email: z.string().nullable(),
  phone: z.string().nullable(),
  notes: z.string().nullable(),
  isActive: z.boolean(),
  /** How many component batches name this manufacturer. */
  batchCount: z.number(),
  createdAt: dt,
  updatedAt: dt,
});

export type CreateManufacturerBody = z.infer<typeof createManufacturerBody>;
export type UpdateManufacturerBody = z.infer<typeof updateManufacturerBody>;
export type ListManufacturersQuery = z.infer<typeof listManufacturersQuery>;
export type ManufacturerResponse = z.infer<typeof manufacturerResponse>;
