const MAX_LENGTH = 40;
/** Room left for a "-99" when the plain SKU is already taken. */
const MAX_BASE = MAX_LENGTH - 4;

/** Upper-case, SKU-safe form of free text: "4.7 kΩ" -> "4.7K", "10µF" -> "10UF". */
function segment(text: string): string {
  return text
    .normalize('NFKC')
    .replace(/[µμ]/g, 'u')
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
}): string {
  const prefix = segment(parts.category).replace(/[^A-Z0-9]/g, '').slice(0, 3) || 'CMP';
  const what = segment(parts.value ?? '') || segment(parts.name);

  return [prefix, what, segment(parts.packageType ?? '')]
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
