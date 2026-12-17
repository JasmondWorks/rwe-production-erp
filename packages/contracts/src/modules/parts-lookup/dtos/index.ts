import { z } from 'zod';

export const searchPartsQuery = z.object({
  /** A part number or a description — whatever is printed on the bag. */
  q: z.string().trim().min(2).max(100),
});

/**
 * One candidate part, mapped onto the shape the compose form understands.
 *
 * Every field is a SUGGESTION. The distributor's attribute names and units
 * vary by manufacturer, so the form pre-fills only what matches the category's
 * own option sets and leaves the rest for a person to choose. Nothing here is
 * stored without being confirmed.
 */
export const partLookupResult = z.object({
  mpn: z.string(),
  manufacturer: z.string().nullable(),
  description: z.string().nullable(),
  datasheetUrl: z.string().nullable(),
  /** Our category's name, when the distributor's own wording implies one. */
  categoryName: z.string().nullable(),
  value: z.string().nullable(),
  packageType: z.string().nullable(),
  mountingType: z.enum(['THROUGH_HOLE', 'SMT']).nullable(),
  /** Keyed by OUR field keys, for the ones that could be recognised. */
  attributes: z.record(z.string(), z.string()),
});

export type SearchPartsQuery = z.infer<typeof searchPartsQuery>;
export type PartLookupResult = z.infer<typeof partLookupResult>;
