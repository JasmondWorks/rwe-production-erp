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
  // A semiconductor has no electrical value — its part number IS the value.
  else if (raw.ManufacturerPartNumber) value = raw.ManufacturerPartNumber;

  const mounting = attribute(raw, /mounting/i) ?? '';
  const attributes: Record<string, string> = {};
  for (const { AttributeName, AttributeValue } of raw.ProductAttributes ?? []) {
    const key = ATTRIBUTE_RULES.find(([pattern]) => pattern.test(AttributeName ?? ''))?.[1];
    if (!key || !AttributeValue) continue;
    // First match wins: Mouser often lists several voltage attributes and the
    // earliest is the headline rating.
    attributes[key] ??= key === 'tolerance' ? normaliseTolerance(AttributeValue) : AttributeValue.trim();
  }

  return {
    mpn: raw.ManufacturerPartNumber?.trim() ?? '',
    manufacturer: raw.Manufacturer?.trim() || null,
    description: raw.Description?.trim() || null,
    datasheetUrl: raw.DataSheetUrl?.trim() || null,
    categoryName: category,
    value,
    packageType: attribute(raw, /package\s*\/?\s*case|case code/i) ?? null,
    mountingType: /surface|smd|smt/i.test(mounting)
      ? 'SMT'
      : /through/i.test(mounting)
        ? 'THROUGH_HOLE'
        : null,
    attributes,
  };
}
