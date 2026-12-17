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
  uniqueBy,
} from '../../../shared/schemas.js';

/**
 * One extra input a category asks for when a component is added to it —
 * "Tolerance" on resistors, "Voltage rating" on capacitors.
 *
 * `key` is what the component's value is stored under, so it never changes
 * once created; renaming a field only changes its `label`.
 */
export const categoryField = z
  .object({
    key: z.string().regex(/^[a-z][a-z0-9_]{0,39}$/),
    label: text(60),
    type: z.enum(['text', 'number', 'select']),
    /** Shown after the value: "V", "W", "%". */
    unit: optionalText(12),
    /**
     * The choices, when `type` is "select".
     *
     * 60 rather than 40 because the seeded catalogue derives these from its own
     * values and the diode reverse-voltage ladder already sits at exactly 40 —
     * one more Zener value would have failed the seed.
     */
    options: z.array(text(60)).max(60).optional(),
    required: z.boolean(),
    /**
     * Whether this field distinguishes one part from another with the same
     * value and package, and so belongs in the generated SKU.
     *
     * A 10k 0603 at 1% and at 5% are different parts that are bought
     * separately and must not collapse into one row. Tolerance on a resistor
     * and voltage rating on a capacitor are the usual cases; most fields are
     * descriptive and stay out, because a SKU carrying every rating is
     * unreadable.
     */
    inSku: z.boolean().optional(),
  })
  .strict()
  .refine((f) => f.type !== 'select' || (f.options?.length ?? 0) > 0, {
    path: ['options'],
    message: 'A list field needs at least one choice',
  });

const categoryFields = z
  .array(categoryField)
  .max(20)
  .refine(uniqueBy((f: CategoryField) => f.key), 'Field keys must be unique')
  .refine(uniqueBy((f: CategoryField) => f.label.toLowerCase()), 'Two fields share a name');

/**
 * The values and packages a component in this category may take.
 *
 * Components are COMPOSED from these rather than chosen from a pre-built
 * catalogue: the cross-product of value, package and every rating runs to
 * millions of combinations, so a catalogue of finished rows is incomplete by
 * construction — there is always one more variant nobody enumerated.
 *
 * Empty means unconstrained, which is where a user-made category starts.
 */
const optionList = z.array(text(60)).max(400);

export const createCategoryBody = z
  .object({
    name: text(120),
    description: optionalText(500),
    fields: categoryFields.optional(),
    nameOptions: optionList.optional(),
    valueOptions: optionList.optional(),
    packageOptions: optionList.optional(),
  })
  .strict();

export const updateCategoryBody = z
  .object({
    name: text(120).optional(),
    description: optionalText(500),
    fields: categoryFields.optional(),
    nameOptions: optionList.optional(),
    valueOptions: optionList.optional(),
    packageOptions: optionList.optional(),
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
  /** Extra inputs the add-component form shows for this category. */
  fields: z.array(categoryField),
  /** What a component here is called. Empty means unconstrained. */
  nameOptions: z.array(z.string()),
  /** The values a component here may take. Empty means unconstrained. */
  valueOptions: z.array(z.string()),
  /** The packages a component here may take. Empty means unconstrained. */
  packageOptions: z.array(z.string()),
  /**
   * Seeded, not user-created. Its name and fields are read-only and it cannot
   * be deactivated — the catalogue under it is keyed on those field keys.
   */
  isSystem: z.boolean(),
  isActive: z.boolean(),
  /** How many components sit under this category. */
  componentCount: z.number(),
  createdAt: dt,
  updatedAt: dt,
});

export type CategoryField = z.infer<typeof categoryField>;
export type CreateCategoryBody = z.infer<typeof createCategoryBody>;
export type UpdateCategoryBody = z.infer<typeof updateCategoryBody>;
export type ListCategoriesQuery = z.infer<typeof listCategoriesQuery>;
export type CategoryResponse = z.infer<typeof categoryResponse>;
