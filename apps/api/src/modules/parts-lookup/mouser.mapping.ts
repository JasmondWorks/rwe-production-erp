import type { PartLookupResult } from '@erp/contracts/modules/parts-lookup/dtos/index';

/** One `{ AttributeName, AttributeValue }` pair as Mouser returns it. */
interface RawAttribute {
  AttributeName?: string;
  AttributeValue?: string;
}

export interface RawMouserPart {
  ManufacturerPartNumber?: string;
  Manufacturer?: string;
  Description?: string;
  DataSheetUrl?: string;
  Category?: string;
  ProductAttributes?: RawAttribute[];
}

/**
 * Mouser's category names are free prose ("Chip Resistor - Surface Mount"),
 * so they are matched on the word that actually decides. Order matters:
 * "Aluminum Electrolytic Capacitors" must not be caught by the ceramic rule,
 * and "Thermistors" must not be caught by the resistor one.
 */
const CATEGORY_RULES: [RegExp, string][] = [
  [/thermistor|varistor|fuse|circuit protection|surge/i, 'Circuit Protection'],
  [/electrolytic|tantalum|polymer|aluminum capacitor/i, 'Electrolytic Capacitors'],
  [/ceramic capacitor|mlcc|capacitor/i, 'Ceramic Capacitors'],
  [/resistor/i, 'Resistors'],
  [/inductor|ferrite|choke/i, 'Inductors & Ferrites'],
  [/transistor|mosfet|igbt|\bfet\b|thyristor|triac|\bscr\b/i, 'Transistors'],
  [/diode|rectifier|zener|\btvs\b|schottky/i, 'Diodes'],
  [/crystal|oscillator|resonator/i, 'Crystals & Oscillators'],
  [/\bleds?\b|opto|photo|display|lamp/i, 'Optoelectronics'],
  [/connector|header|terminal|socket|receptacle/i, 'Connectors'],
  [/switch|relay|encoder|buzzer|fan|speaker/i, 'Electromechanical'],
  [
    /circuit|ic\b|microcontroller|amplifier|regulator|logic|memory|interface|eeprom|flash|\bram\b|clock|timer|sensor|driver|converter|\badc\b|\bdac\b/i,
    'Integrated Circuits',
  ],
];

/** Which of our category fields a Mouser attribute name corresponds to. */
const ATTRIBUTE_RULES: [RegExp, string][] = [
  [/^tolerance$/i, 'tolerance'],
  [/power/i, 'power'],
  [/voltage/i, 'voltage'],
  [/dielectric/i, 'dielectric'],
  [/temperature coefficient/i, 'temp_coeff'],
  [/current rating|rated current/i, 'current'],
  [/frequency/i, 'frequency'],
  [/forward voltage/i, 'vf'],
];

const attribute = (raw: RawMouserPart, pattern: RegExp): string | undefined =>
  raw.ProductAttributes?.find((a) => pattern.test(a.AttributeName ?? ''))?.AttributeValue?.trim();

/**
 * A plain "voltage rating" means a different field in different categories —
 * `v_max` on a transistor, `vr` (reverse voltage, as distinct from `vf`
 * forward) on a diode, `voltage` as-is on a capacitor or a protection device.
 * `applySuggestion` on the form only ever reads `part.attributes[field.key]`,
 * so a value sitting under the wrong key is silently unused rather than wrong
 * — but it IS wasted, which real Mouser data caught: a transistor's rating
 * came back correctly as "60" and then matched nothing, because its field is
 * `v_max`, not `voltage`.
 *
 * Categories genuinely keyed `voltage` in `catalogue.ts`: Ceramic Capacitors,
 * Electrolytic Capacitors, Electromechanical, Circuit Protection.
 */
const VOLTAGE_FIELD_BY_CATEGORY: Record<string, string> = {
  Transistors: 'v_max',
  Diodes: 'vr',
  'Integrated Circuits': 'vcc_max',
  'Ceramic Capacitors': 'voltage',
  'Electrolytic Capacitors': 'voltage',
  Electromechanical: 'voltage',
  'Circuit Protection': 'voltage',
};

/**
 * Categories KNOWN to have no voltage-shaped field, as opposed to a category
 * this mapping could not identify at all. The two are different cases: for an
 * unrecognised category the generic guess is kept, because it might still be
 * right and nothing better is on offer; for one of these, it is known wrong
 * and is dropped rather than left under a key nothing in the category reads.
 */
const NO_VOLTAGE_FIELD = new Set([
  'Resistors',
  'Connectors',
  'Crystals & Oscillators',
  'Inductors & Ferrites',
  'Optoelectronics',
]);

/** Moves a generic `voltage` guess onto the key the category actually uses. */
function remapVoltage(category: string | null, attributes: Record<string, string>): void {
  if (!attributes.voltage || !category) return;
  if (NO_VOLTAGE_FIELD.has(category)) {
    delete attributes.voltage;
    return;
  }
  const target = VOLTAGE_FIELD_BY_CATEGORY[category];
  if (target && target !== 'voltage') {
    attributes[target] = attributes.voltage;
    delete attributes.voltage;
  }
}

/**
 * "10 kOhms" -> "10k", "4.7 Ohms" -> "4.7R", "1 MOhms" -> "1M".
 *
 * The suffix style has to match what the category offers, or the pre-filled
 * value will not be in the dropdown and the form will silently drop it.
 */
export function normaliseResistance(value: string): string {
  const match = /^([\d.]+)\s*([kKmM])?\s*(?:ohms?|Ω)/i.exec(value.trim());
  if (!match) return value.trim();
  const [, digits, multiplier] = match;
  if (!multiplier) return `${digits}R`;
  return `${digits}${multiplier.toLowerCase() === 'k' ? 'k' : 'M'}`;
}

/** "100 nF" -> "100nF", "10 µF" -> "10uF", "22 pF" -> "22pF". */
export function normaliseCapacitance(value: string): string {
  const match = /^([\d.]+)\s*([pnuµm]?)F/i.exec(value.trim());
  if (!match) return value.trim();
  const [, digits, prefix] = match;
  return `${digits}${(prefix ?? '').replace(/µ/g, 'u').toLowerCase()}F`;
}

/** "±1%" -> "1%". The sign is noise; the magnitude is what is ordered. */
export const normaliseTolerance = (value: string): string =>
  value.replace(/^[±+\-\s]+/, '').trim();

/**
 * What `ProductAttributes` is supposed to carry, picked out of `Description`
 * instead.
 *
 * On a standard Mouser Search API key, `ProductAttributes` holds only
 * packaging facts (`Packaging`, `Standard Pack Qty`) — resistance, tolerance,
 * power, voltage and package are not there at all, on either the keyword or
 * the part-number endpoint. They ARE in `Description`, loosely formatted and
 * ordered differently per category: a resistor reads "...Chip Resistor 0603,
 * 10kOhms, 1%, 1/10W", a capacitor "...50 V 0.1uF Y5V 0603 20%". This is a
 * fallback, used only for whatever `ProductAttributes` did not supply — a
 * richer account tier should win where it disagrees.
 */
function parseDescription(description: string): {
  value: string | null;
  packageType: string | null;
  attributes: Record<string, string>;
} {
  const attributes: Record<string, string> = {};
  let value: string | null = null;

  const resistance = /\b([\d.]+\s*[kKmM]?\s*(?:ohms?|Ω))\b/i.exec(description)?.[1];
  const capacitance = /\b([\d.]+\s*[pnuµm]?F)\b/i.exec(description)?.[1];
  if (resistance) value = normaliseResistance(resistance);
  else if (capacitance) value = normaliseCapacitance(capacitance);

  const tolerance = /(?<![\d.])([\d.]+%)/.exec(description)?.[1];
  if (tolerance) attributes.tolerance = tolerance;

  // "1/10W", "1/4W", "2W" — written as a fraction, unlike every other unit here.
  const power = /\b(\d+\/\d+W|\d+(?:\.\d+)?W)\b/.exec(description)?.[1];
  if (power) attributes.power = power;

  // A voltage rating in a capacitor's description reads "50 V"; a resistor's
  // never does, so this cannot collide with the value already matched above.
  const voltage = /\b(\d+(?:\.\d+)?)\s*V\b(?!\w)/.exec(description)?.[1];
  if (voltage && !resistance) attributes.voltage = voltage;

  const dielectric = /\b(C0G|NP0|X5R|X7R|X7S|Y5V)\b/i.exec(description)?.[1];
  if (dielectric) attributes.dielectric = dielectric.toUpperCase();

  // A package token: digits-only (0603, 1206) or a letter+digit case code
  // (SOT-23, TO-92, DO-41) — whichever appears, matched as a whole word so it
  // is not a fragment of a part number.
  const pkg = /\b(0[2-9]\d{2}|1\d{3}|[A-Z]{2,5}-\d{1,3}[A-Z]{0,3})\b/.exec(description)?.[1];

  return { value, packageType: pkg ?? null, attributes };
}

/**
 * Maps one Mouser part onto the shape the compose form understands.
 *
 * Everything here is BEST EFFORT and presented for confirmation, never saved
 * blind. Mouser's attribute names and units vary by manufacturer, so a wrong
 * guess is expected; what must not happen is a wrong guess being stored. The
 * form only pre-fills a value that exists in the category's own option set and
 * leaves anything else blank.
 */
export function normaliseMouserPart(raw: RawMouserPart): PartLookupResult {
  const category = CATEGORY_RULES.find(([pattern]) => pattern.test(raw.Category ?? ''))?.[1] ?? null;

  const resistance = attribute(raw, /^resistance$/i);
  const capacitance = attribute(raw, /^capacitance$/i);
  const inductance = attribute(raw, /^inductance$/i);

  let value: string | null = null;
  if (resistance) value = normaliseResistance(resistance);
  else if (capacitance) value = normaliseCapacitance(capacitance);
  else if (inductance) value = inductance;
  // Falls through to the description, then to the part number, below —
  // this tier's ProductAttributes rarely carries any of these three.

  const mounting = attribute(raw, /mounting/i) ?? '';
  const attributes: Record<string, string> = {};
  for (const { AttributeName, AttributeValue } of raw.ProductAttributes ?? []) {
    const key = ATTRIBUTE_RULES.find(([pattern]) => pattern.test(AttributeName ?? ''))?.[1];
    if (!key || !AttributeValue) continue;
    // First match wins: Mouser often lists several voltage attributes and the
    // earliest is the headline rating.
    attributes[key] ??= key === 'tolerance' ? normaliseTolerance(AttributeValue) : AttributeValue.trim();
  }

  let packageType = attribute(raw, /package\s*\/?\s*case|case code/i) ?? null;

  // The structured fields are the norm on the richer API tiers; this account
  // does not have them, so whatever is still missing is filled from the
  // description rather than left blank. Structured data always wins where it
  // exists — this never overwrites it.
  if ((!value || !packageType || Object.keys(attributes).length === 0) && raw.Description) {
    const parsed = parseDescription(raw.Description);
    value ??= parsed.value;
    packageType ??= parsed.packageType;
    for (const [key, val] of Object.entries(parsed.attributes)) attributes[key] ??= val;
  }

  // A semiconductor has no electrical value of its own — its part number IS
  // the value — so this only applies once resistance/capacitance/inductance
  // and the description have both had their chance to supply a real one.
  value ??= raw.ManufacturerPartNumber?.trim() || null;

  remapVoltage(category, attributes);

  return {
    mpn: raw.ManufacturerPartNumber?.trim() ?? '',
    manufacturer: raw.Manufacturer?.trim() || null,
    description: raw.Description?.trim() || null,
    datasheetUrl: raw.DataSheetUrl?.trim() || null,
    categoryName: category,
    value,
    packageType,
    mountingType: /surface|smd|smt/i.test(mounting)
      ? 'SMT'
      : /through/i.test(mounting)
        ? 'THROUGH_HOLE'
        : null,
    attributes,
  };
}
