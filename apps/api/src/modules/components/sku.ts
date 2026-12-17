import type { CategoryField } from '@erp/contracts/modules/categories/dtos/index';

const MAX_LENGTH = 40;
/** Room left for a "-99" when the plain SKU is already taken. */
const MAX_BASE = MAX_LENGTH - 4;

/** Upper-case, SKU-safe form of free text: "4.7 kΩ" -> "4.7K", "10µF" -> "10UF". */
function segment(text: string): string {
  return text
    .normalize('NFKC')
    .replace(/[µμ]/g, 'u')
    // Percent would otherwise be stripped as punctuation, making 1% and 5%
    // read as a bare "1" and "5" in the SKU.
    .replace(/%/g, 'PCT')
    // After a multiplier the ohm sign adds nothing; alone it becomes R (10R).
    .replace(/([km])\s*(?:Ω|ohms?)/gi, '$1')
    .replace(/\s*(?:Ω|ohms?)/gi, 'R')
    .replace(/(\d)\s+(?=(?:[pnum]?[FHVAW]|[km])\b)/gi, '$1')
    .toUpperCase()
    .replace(/[^A-Z0-9.]+/g, '-')
    .replace(/^[-.]+|[-.]+$/g, '');
}

/**
 * The SKU a component gets when nobody typed one: category, value, package —
 * RES-10K-0603. A part with no value uses its name instead.
 */
export function buildSku(parts: {
  category: string;
  name: string;
  value?: string | null | undefined;
  packageType?: string | null | undefined;
  /**
   * Values of the category's SKU-discriminating fields, already carrying their
   * unit ("1%", "50V"). Without these a 10k 0603 at 1% and at 5% are one SKU,
   * so the second part can never be created.
   */
  variant?: readonly string[] | undefined;
}): string {
  const prefix = segment(parts.category).replace(/[^A-Z0-9]/g, '').slice(0, 3) || 'CMP';
  const what = segment(parts.value ?? '') || segment(parts.name);

  return [prefix, what, segment(parts.packageType ?? ''), ...(parts.variant ?? []).map(segment)]
    .filter(Boolean)
    .join('-')
    .slice(0, MAX_BASE)
    .replace(/[-.]+$/, '');
}

/** First free SKU: the base itself, then -2, -3… */
export async function firstFreeSku(
  base: string,
  isTaken: (sku: string) => Promise<boolean>,
): Promise<string> {
  let candidate = base;
  for (let n = 2; await isTaken(candidate); n += 1) candidate = `${base}-${n}`;
  return candidate;
}

/**
 * The SKU-discriminating attribute values for a category, in field order and
 * carrying their unit — ["1%"], ["50V"].
 *
 * Shared by componentsService and the catalogue seed so the two cannot
 * generate different SKUs for the same part, which would make the seed insert
 * duplicates of components a user had already created.
 */
export function skuVariant(
  fields: readonly CategoryField[],
  attributes: Readonly<Record<string, string>>,
): string[] {
  return fields
    .filter((field) => field.inSku)
    .flatMap((field) => {
      const value = attributes[field.key];
      return value ? [`${value}${field.unit ?? ''}`] : [];
    });
}
