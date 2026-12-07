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

/**
 * Suppliers and distributors share these shapes by design (API Contracts
 * section 3). They stay separate modules — a module never reaches into
 * another's repository — but the field set is defined once.
 */
export const partyFields = {
  name: text(160),
  contactName: optionalText(120),
  email: email.optional(),
  phone: z.string().trim().max(40).optional(),
  address: optionalText(300),
  notes: optionalText(1000),
};

export const createSupplierBody = z.object(partyFields).strict();

export const updateSupplierBody = z
  .object(partyFields)
  .partial()
  .extend({ isActive: z.boolean().optional() })
  .strict()
  .refine(nonEmptyObject, 'At least one field is required');

export const listPartiesQuery = pageQuery.extend({
  q: z.string().trim().max(100).optional(),
  isActive: boolQuery.optional(),
  sort: z.enum(['name', 'createdAt']).default('name'),
  dir: sortDir,
});

export const partyResponse = z.object({
  id,
  name: z.string(),
  contactName: z.string().nullable(),
  email: z.string().nullable(),
  phone: z.string().nullable(),
  address: z.string().nullable(),
  notes: z.string().nullable(),
  isActive: z.boolean(),
  createdAt: dt,
  updatedAt: dt,
});

export type CreateSupplierBody = z.infer<typeof createSupplierBody>;
export type UpdateSupplierBody = z.infer<typeof updateSupplierBody>;
export type ListPartiesQuery = z.infer<typeof listPartiesQuery>;
export type PartyResponse = z.infer<typeof partyResponse>;
