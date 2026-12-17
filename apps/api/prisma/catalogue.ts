/**
 * The system catalogue: the categories and components every electronics build
 * draws on, so a new install is usable before anyone types a part number.
 *
 * These are GENERIC parts, not purchase decisions. "Resistor 10k 0603 1%" is a
 * thing a BOM asks for; which manufacturer's 10k arrives is a property of the
 * batch, and which MPN this site actually buys is left blank for the user to
 * fill in. That is why `mpn` is absent here and editable on a system component.
 *
 * Seeded by `pnpm db:seed:components`. Adding an entry here and re-running is
 * safe — the seed is additive and matches on the generated SKU.
 */

import type { CategoryField } from '@erp/contracts/modules/categories/dtos/index';

export type Mounting = 'SMT' | 'THROUGH_HOLE';

export interface CatalogueComponent {
  name: string;
  value?: string;
  packageType?: string;
  mountingType?: Mounting;
  /** Keys must be fields of the owning category — the seed checks this. */
  attributes?: Record<string, string>;
  description?: string;
  unit?: string;
  reorderLevel?: number;
}

export interface CatalogueCategory {
  name: string;
  description: string;
  fields: CategoryField[];
  components: CatalogueComponent[];
}

// ---- field builders ------------------------------------------------------
// Repeated verbatim across categories otherwise, and a typo'd key is invisible
// until a component's attributes silently fail to match it.

const num = (
  key: string,
  label: string,
  unit: string,
  required = false,
  inSku = false,
): CategoryField => ({ key, label, type: 'number', unit, required, inSku });

const pick = (
  key: string,
  label: string,
  options: string[],
  required = false,
  inSku = false,
): CategoryField => ({ key, label, type: 'select', options, required, inSku });

const TOLERANCE_VALUES = ['0.1%', '0.5%', '1%', '2%', '5%', '10%', '20%'];
const TOLERANCE = pick('tolerance', 'Tolerance', TOLERANCE_VALUES);
/** On a resistor the tolerance is what you order by, so it is part of the SKU. */
const TOLERANCE_IN_SKU = pick('tolerance', 'Tolerance', TOLERANCE_VALUES, false, true);

// ---- standard value series ----------------------------------------------
// Passives are not stocked at arbitrary values: they come in the IEC 60063
// preferred series, where each decade is divided into 6, 12 or 24 steps chosen
// so that consecutive values differ by about one tolerance band. Listing them
// by hand is how a catalogue ends up with gaps, so they are generated.

/** 20% tolerance band — 6 steps per decade. */
const E6 = [1.0, 1.5, 2.2, 3.3, 4.7, 6.8];
/** 10% — 12 steps. */
const E12 = [1.0, 1.2, 1.5, 1.8, 2.2, 2.7, 3.3, 3.9, 4.7, 5.6, 6.8, 8.2];
/** 5% and tighter — 24 steps. */
const E24 = [
  1.0, 1.1, 1.2, 1.3, 1.5, 1.6, 1.8, 2.0, 2.2, 2.4, 2.7, 3.0,
  3.3, 3.6, 3.9, 4.3, 4.7, 5.1, 5.6, 6.2, 6.8, 7.5, 8.2, 9.1,
];

/** 4.7 not 4.7000000000000002, and 10 not 10.0. */
const trim = (n: number): string => String(Number(n.toPrecision(3)));

/** 4700 -> "4.7k", 470 -> "470R", 1000000 -> "1M". */
function ohms(value: number): string {
  if (value >= 1e6) return `${trim(value / 1e6)}M`;
  if (value >= 1e3) return `${trim(value / 1e3)}k`;
  return `${trim(value)}R`;
}

/** Picofarads in, the conventional spelling out: 100 -> "100pF", 1e5 -> "100nF". */
function farads(picofarads: number): string {
  if (picofarads >= 1e6) return `${trim(picofarads / 1e6)}uF`;
  if (picofarads >= 1e3) return `${trim(picofarads / 1e3)}nF`;
  return `${trim(picofarads)}pF`;
}

/** Microhenries in: 1000 -> "1mH". */
function henries(microhenries: number): string {
  return microhenries >= 1e3 ? `${trim(microhenries / 1e3)}mH` : `${trim(microhenries)}uH`;
}

/**
 * Every value of `series` across the given decade multipliers, formatted by
 * `format`. The top of the range is included explicitly because a decade list
 * stops one step short of it: E24 from 1 to 1e6 ends at 9.1M, not 10M.
 */
function series(
  steps: number[],
  decades: number[],
  format: (value: number) => string,
  top?: number,
): string[] {
  const values = decades.flatMap((decade) => steps.map((step) => format(step * decade)));
  return top === undefined ? values : [...values, format(top)];
}

/**
 * The same part in a second package. A BOM line asks for "10k 1%" and the
 * board decides whether that arrives as an 0603 chip or an axial resistor, so
 * both have to exist as separate components: different package, different SKU,
 * same electrical value. `buildSku` keys on value AND package, so the twin gets
 * its own SKU for free.
 */
const inPackage = (
  base: CatalogueComponent,
  packageType: string,
  mountingType: Mounting,
  overrides: Partial<CatalogueComponent> = {},
): CatalogueComponent => ({ ...base, packageType, mountingType, ...overrides });

/**
 * The same run again at each of several ratings — a 10k 0603 exists at 1% and
 * at 5%, bought separately and stocked separately. The field crossed here must
 * be marked `inSku`, or every variant collapses onto one SKU.
 */
const acrossVariants = (
  components: CatalogueComponent[],
  key: string,
  values: string[],
): CatalogueComponent[] =>
  values.flatMap((value) =>
    components.map((component) => ({
      ...component,
      attributes: { ...component.attributes, [key]: value },
    })),
  );

/** Every member of a run, re-packaged. */
const repackage = (
  components: CatalogueComponent[],
  packageType: string,
  mountingType: Mounting,
  overrides: Partial<CatalogueComponent> = {},
): CatalogueComponent[] =>
  components.map((c) => inPackage(c, packageType, mountingType, overrides));

/**
 * Shorthand for a run of same-shaped parts. An entry is either a bare value, or
 * a value with the attributes that genuinely differ across the run — a 3-pin
 * connector's position count, a Zener's voltage, a green LED's forward drop.
 * Without the second form the shared `base` would quietly assert the first
 * part's numbers for all of them.
 */
type FamilyEntry = string | [value: string, attributes: Record<string, string>];

const family = (
  base: Omit<CatalogueComponent, 'value'>,
  entries: FamilyEntry[],
): CatalogueComponent[] =>
  entries.map((entry) => {
    const [value, overrides] = typeof entry === 'string' ? [entry, {}] : entry;
    return { ...base, value, attributes: { ...base.attributes, ...overrides } };
  });


/**
 * The resistor decades, in the three packages that actually get stocked: 0603
 * as the default chip, 0805 where hand-soldering or a little more power is
 * wanted, and axial for through-hole boards and prototyping.
 */
/**
 * The preferred Zener voltages, 2.4 V to 39 V. Not a clean E-series — the
 * ladder is set by what the junction will actually hold — so it is listed.
 */
const ZENER_VOLTAGES: FamilyEntry[] = [
  '2.4V', '2.7V', '3V', '3.3V', '3.6V', '3.9V', '4.3V', '4.7V', '5.1V', '5.6V',
  '6.2V', '6.8V', '7.5V', '8.2V', '9.1V', '10V', '11V', '12V', '13V', '15V',
  '16V', '18V', '20V', '22V', '24V', '27V', '30V', '33V', '36V', '39V',
].map((v) => [v, { vr: v.replace('V', '') }]);

/** Standard crystal frequencies in MHz, as stocked. */
const CRYSTAL_FREQUENCIES: FamilyEntry[] = [
  '1.8432', '2', '3.2768', '3.579545', '4', '4.9152', '6', '7.3728', '8',
  '10', '11.0592', '12', '12.288', '14.7456', '16', '18.432', '20', '24',
  '25', '26', '27', '32', '40', '48',
].map((f) => [`${f}MHz`, { frequency: f }]);

const RESISTOR_DECADES = [1, 10, 100, 1e3, 1e4, 1e5, 1e6];

/** E24, 1R to 10M — the full 5% range, 169 values. */
const RESISTORS_E24 = series(E24, RESISTOR_DECADES, ohms, 1e7);
/** E12, same span — what a 0805 or axial part is normally stocked at. */
const RESISTORS_E12 = series(E12, RESISTOR_DECADES, ohms, 1e7);
/** E6, for the power packages, where the choice is driven by dissipation. */
const RESISTORS_E6 = series(E6, RESISTOR_DECADES, ohms, 1e7);

const CHIP_RESISTORS_0603 = family(
  {
    name: 'Chip resistor',
    packageType: '0603',
    mountingType: 'SMT',
    attributes: { tolerance: '1%', power: '1/10W', temp_coeff: '100' },
    reorderLevel: 1000,
  },
  RESISTORS_E24,
);

const CATEGORIES: CatalogueCategory[] = [
  {
    name: 'Resistors',
    description: 'Fixed resistors — thick film chip and through-hole carbon/metal film',
    fields: [
      TOLERANCE_IN_SKU,
      pick('power', 'Power rating', ['1/16W', '1/10W', '1/8W', '1/4W', '1/2W', '1W', '2W']),
      num('temp_coeff', 'Temperature coefficient', 'ppm/°C'),
    ],
    components: [
      {
        name: 'Zero-ohm jumper',
        value: '0R',
        packageType: '0603',
        mountingType: 'SMT',
        attributes: { power: '1/10W' },
        description: 'Link across a cut track or a configuration strap.',
        reorderLevel: 500,
      },
      // 1% and 5% in every chip package: two real parts, two SKUs.
      ...acrossVariants(CHIP_RESISTORS_0603, 'tolerance', ['1%', '5%']),
      // The same span as 0805 chips — easier to hand-solder, 1/8 W. E12
      // rather than E24: nobody stocks 24 steps per decade in a second package.
      ...family(
        {
          name: 'Chip resistor',
          packageType: '0805',
          mountingType: 'SMT',
          attributes: { tolerance: '1%', power: '1/8W', temp_coeff: '100' },
          reorderLevel: 500,
        },
        RESISTORS_E12,
      ).flatMap((part) =>
        ['1%', '5%'].map((tolerance) => ({
          ...part,
          attributes: { ...part.attributes, tolerance },
        })),
      ),
      // ...and as axial carbon film, for through-hole boards. Looser and
      // cheaper, which is why it is 5% rather than 1%.
      ...family(
        {
          name: 'Carbon film resistor',
          packageType: 'Axial 0.25W',
          mountingType: 'THROUGH_HOLE',
          attributes: { tolerance: '5%', power: '1/4W' },
          reorderLevel: 100,
        },
        RESISTORS_E12,
      ).flatMap((part) =>
        // The 1% axial is a metal film part, not carbon — different name,
        // same body size.
        [
          part,
          {
            ...part,
            name: 'Metal film resistor',
            attributes: { ...part.attributes, tolerance: '1%' },
          },
        ],
      ),
      // 1206 only where the extra 1/4 W is the reason to choose it — current
      // sense, bleeders, LED series resistors on a higher rail.
      ...family(
        {
          name: 'Chip resistor',
          packageType: '1206',
          mountingType: 'SMT',
          attributes: { tolerance: '1%', power: '1/4W', temp_coeff: '100' },
          reorderLevel: 200,
        },
        RESISTORS_E6,
      ).flatMap((part) =>
        ['1%', '5%'].map((tolerance) => ({
          ...part,
          attributes: { ...part.attributes, tolerance },
        })),
      ),
      // 1 W and 2 W axials, for the cases a chip resistor cannot carry.
      ...family(
        {
          name: 'Metal film resistor',
          packageType: 'Axial 1W',
          mountingType: 'THROUGH_HOLE',
          attributes: { tolerance: '1%', power: '1W' },
          reorderLevel: 50,
        },
        RESISTORS_E6,
      ),
    ],
  },

  {
    name: 'Ceramic Capacitors',
    description: 'MLCC chip and through-hole ceramic capacitors',
    fields: [
      // A 100nF 0603 at 16 V and at 50 V are different parts at different
      // prices, so the rating is part of the SKU.
      num('voltage', 'Voltage rating', 'V', true, true),
      pick('dielectric', 'Dielectric', ['C0G/NP0', 'X5R', 'X7R', 'X7S', 'Y5V']),
      TOLERANCE,
    ],
    components: [
      // C0G/NP0 — the stable dielectric, used where the value matters
      // (timing, filters). 1pF to 1nF, E12.
      ...family(
        {
          name: 'Ceramic capacitor',
          packageType: '0603',
          mountingType: 'SMT',
          attributes: { voltage: '50', dielectric: 'C0G/NP0', tolerance: '5%' },
          reorderLevel: 500,
        },
        series(E12, [1, 10, 100], farads),
      ),
      // X7R — the bulk of decoupling. 1nF to 1uF, E6.
      ...family(
        {
          name: 'Ceramic capacitor',
          packageType: '0603',
          mountingType: 'SMT',
          attributes: { voltage: '25', dielectric: 'X7R', tolerance: '10%' },
          reorderLevel: 1000,
        },
        series(E6, [1e3, 1e4, 1e5], farads, 1e6),
      ).flatMap((part) =>
        ['16', '25', '50'].map((voltage) => ({
          ...part,
          attributes: { ...part.attributes, voltage },
        })),
      ),
      // The same X7R span as 0805, for hand assembly and higher voltage.
      ...family(
        {
          name: 'Ceramic capacitor',
          packageType: '0805',
          mountingType: 'SMT',
          attributes: { voltage: '50', dielectric: 'X7R', tolerance: '10%' },
          reorderLevel: 500,
        },
        series(E6, [1e3, 1e4, 1e5], farads, 1e6),
      ).flatMap((part) =>
        ['25', '50', '100'].map((voltage) => ({
          ...part,
          attributes: { ...part.attributes, voltage },
        })),
      ),
      // X5R above 1uF, where the value trades against size and bias.
      ...family(
        {
          name: 'Ceramic capacitor',
          packageType: '0805',
          mountingType: 'SMT',
          attributes: { voltage: '16', dielectric: 'X5R', tolerance: '20%' },
          reorderLevel: 500,
        },
        ['2.2uF', '4.7uF', '10uF', '22uF'],
      ).flatMap((part) =>
        // Above a microfarad the rating trades hard against size, so the low
        // voltages are the ones actually stocked.
        ['6.3', '10', '16', '25'].map((voltage) => ({
          ...part,
          attributes: { ...part.attributes, voltage },
        })),
      ),
      ...family(
        {
          name: 'Ceramic capacitor',
          packageType: '1206',
          mountingType: 'SMT',
          attributes: { voltage: '25', dielectric: 'X5R', tolerance: '20%' },
          reorderLevel: 200,
        },
        ['4.7uF', '10uF', '22uF', '47uF', '100uF'],
      ).flatMap((part) =>
        ['10', '16', '25'].map((voltage) => ({
          ...part,
          attributes: { ...part.attributes, voltage },
        })),
      ),
      // The through-hole half: disc ceramics, 10pF to 100nF, E6.
      ...family(
        {
          name: 'Ceramic disc capacitor',
          packageType: 'Disc 5mm',
          mountingType: 'THROUGH_HOLE',
          attributes: { voltage: '50', dielectric: 'Y5V', tolerance: '20%' },
          reorderLevel: 100,
        },
        series(E6, [10, 100, 1e3, 1e4], farads, 1e5),
      ),
      // ...and the multilayer THT part, which holds its value far better than
      // a disc and is what a decoupling position actually wants.
      ...family(
        {
          name: 'Multilayer ceramic capacitor, through-hole',
          packageType: 'Radial 2.54mm',
          mountingType: 'THROUGH_HOLE',
          attributes: { voltage: '50', dielectric: 'X7R', tolerance: '10%' },
          reorderLevel: 100,
        },
        ['1nF', '10nF', '100nF', '1uF'],
      ),
    ],
  },

  {
    name: 'Electrolytic Capacitors',
    description: 'Aluminium electrolytic and tantalum capacitors — polarised',
    fields: [
      // For an electrolytic the rating IS the part: a 100uF 16V and a 100uF
      // 50V differ in size, price and lifetime.
      num('voltage', 'Voltage rating', 'V', true, true),
      TOLERANCE,
      num('esr', 'ESR', 'mΩ'),
      num('life_hours', 'Rated life at 105 °C', 'h'),
    ],
    components: [
      // 1uF to 4700uF in E6 — the standard radial range, at the three voltage
      // ratings that cover a 5 V, 12 V and 24 V design.
      ...family(
        {
          name: 'Aluminium electrolytic capacitor',
          packageType: 'Radial 5mm',
          mountingType: 'THROUGH_HOLE',
          attributes: { voltage: '25', tolerance: '20%', life_hours: '2000' },
          reorderLevel: 100,
        },
        series(E6, [1, 10, 100], (v) => `${trim(v)}uF`, 1000),
      ).flatMap((part) =>
        ['16', '25', '50'].map((voltage) => ({
          ...part,
          attributes: { ...part.attributes, voltage },
        })),
      ),
      ...family(
        {
          name: 'Aluminium electrolytic capacitor',
          packageType: 'Radial 10mm',
          mountingType: 'THROUGH_HOLE',
          attributes: { voltage: '50', tolerance: '20%', life_hours: '2000' },
          reorderLevel: 50,
        },
        ['100uF', '220uF', '470uF', '1000uF', '2200uF', '4700uF'],
      ).flatMap((part) =>
        ['25', '50', '63'].map((voltage) => ({
          ...part,
          attributes: { ...part.attributes, voltage },
        })),
      ),
      // The surface-mount half: V-chip aluminium.
      ...family(
        {
          name: 'Aluminium electrolytic capacitor, SMD',
          packageType: 'V-chip 6.3mm',
          mountingType: 'SMT',
          attributes: { voltage: '25', tolerance: '20%', life_hours: '2000' },
          reorderLevel: 100,
        },
        ['1uF', '4.7uF', '10uF', '22uF', '47uF', '100uF', '220uF', '470uF'],
      ).flatMap((part) =>
        ['16', '25', '35'].map((voltage) => ({
          ...part,
          attributes: { ...part.attributes, voltage },
        })),
      ),
      // Tantalum, where ESR and height matter more than cost.
      ...family(
        {
          name: 'Tantalum capacitor',
          packageType: 'Case A (1206)',
          mountingType: 'SMT',
          attributes: { voltage: '16', tolerance: '10%', esr: '1500' },
          reorderLevel: 100,
        },
        ['1uF', '2.2uF', '4.7uF', '10uF', '22uF'],
      ).flatMap((part) =>
        ['10', '16', '25'].map((voltage) => ({
          ...part,
          attributes: { ...part.attributes, voltage },
        })),
      ),
      // Polymer, for the low-ESR positions on a switching rail.
      ...family(
        {
          name: 'Polymer electrolytic capacitor',
          packageType: 'Case B (2312)',
          mountingType: 'SMT',
          attributes: { voltage: '16', tolerance: '20%', esr: '25' },
          reorderLevel: 50,
        },
        ['47uF', '100uF', '220uF', '330uF'],
      ).flatMap((part) =>
        ['16', '25'].map((voltage) => ({
          ...part,
          attributes: { ...part.attributes, voltage },
        })),
      ),
    ],
  },

  {
    name: 'Inductors & Ferrites',
    description: 'Power inductors, RF chokes and ferrite beads',
    fields: [
      num('current', 'Saturation current', 'A'),
      num('dcr', 'DC resistance', 'mΩ'),
      TOLERANCE,
      pick('core', 'Core', ['Ferrite', 'Iron powder', 'Air', 'Shielded ferrite']),
    ],
    components: [
      // 1uH to 1mH in E6, the standard power-inductor range, in both mountings.
      ...family(
        {
          name: 'Power inductor',
          packageType: 'SMD 4x4mm',
          mountingType: 'SMT',
          attributes: { current: '1.5', tolerance: '20%', core: 'Shielded ferrite' },
          reorderLevel: 100,
        },
        series(E6, [1, 10, 100], henries, 1e3),
      ),
      ...family(
        {
          name: 'Radial power inductor',
          packageType: 'Radial 8mm',
          mountingType: 'THROUGH_HOLE',
          attributes: { current: '1.5', tolerance: '10%', core: 'Shielded ferrite' },
          reorderLevel: 50,
        },
        series(E6, [1, 10, 100], henries, 1e3),
      ),
      ...family(
        {
          name: 'Axial RF choke',
          packageType: 'Axial 0.25W',
          mountingType: 'THROUGH_HOLE',
          attributes: { current: '0.3', tolerance: '10%', core: 'Ferrite' },
          reorderLevel: 50,
        },
        series(E6, [1, 10, 100], henries, 1e3),
      ),
      // Ferrite beads are specified by impedance at 100 MHz, not inductance.
      ...family(
        {
          name: 'Ferrite bead',
          packageType: '0603',
          mountingType: 'SMT',
          attributes: { current: '0.5', dcr: '350', core: 'Ferrite' },
          description: 'Supply-rail noise suppression, not a filter inductor.',
          reorderLevel: 200,
        },
        ['30R@100MHz', '60R@100MHz', '120R@100MHz', '220R@100MHz', '600R@100MHz', '1k@100MHz'],
      ),
      {
        name: 'Ferrite bead, through-hole',
        value: '600R@100MHz',
        packageType: 'Axial lead',
        mountingType: 'THROUGH_HOLE',
        attributes: { current: '2', dcr: '20', core: 'Ferrite' },
        reorderLevel: 50,
      },
      {
        name: 'Common-mode choke',
        value: '100uH',
        packageType: 'SMD 4532',
        mountingType: 'SMT',
        attributes: { current: '0.3', core: 'Ferrite' },
        reorderLevel: 50,
      },
    ],
  },

  {
    name: 'Diodes',
    description: 'Rectifier, Schottky, Zener, signal and TVS diodes',
    fields: [
      num('vf', 'Forward voltage', 'V'),
      num('vr', 'Reverse voltage', 'V', true),
      num('if_avg', 'Average forward current', 'A'),
      pick('diode_type', 'Diode type', [
        'Signal',
        'Rectifier',
        'Schottky',
        'Zener',
        'TVS',
        'Bridge',
      ], true),
    ],
    components: [
      {
        name: 'Signal diode 1N4148',
        value: '1N4148',
        packageType: 'DO-35',
        mountingType: 'THROUGH_HOLE',
        attributes: { vf: '0.72', vr: '100', if_avg: '0.3', diode_type: 'Signal' },
        reorderLevel: 200,
      },
      {
        name: 'Signal diode 1N4148W',
        value: '1N4148W',
        packageType: 'SOD-123',
        mountingType: 'SMT',
        attributes: { vf: '0.72', vr: '100', if_avg: '0.3', diode_type: 'Signal' },
        reorderLevel: 200,
      },
      {
        name: 'Rectifier diode 1N4007',
        value: '1N4007',
        packageType: 'DO-41',
        mountingType: 'THROUGH_HOLE',
        attributes: { vf: '1.1', vr: '1000', if_avg: '1', diode_type: 'Rectifier' },
        reorderLevel: 200,
      },
      {
        name: 'Rectifier diode 1N5408',
        value: '1N5408',
        packageType: 'DO-201AD',
        mountingType: 'THROUGH_HOLE',
        attributes: { vf: '1.2', vr: '1000', if_avg: '3', diode_type: 'Rectifier' },
        reorderLevel: 50,
      },
      {
        name: 'Schottky diode 1N5819',
        value: '1N5819',
        packageType: 'DO-41',
        mountingType: 'THROUGH_HOLE',
        attributes: { vf: '0.45', vr: '40', if_avg: '1', diode_type: 'Schottky' },
        reorderLevel: 100,
      },
      {
        name: 'Schottky diode SS34',
        value: 'SS34',
        packageType: 'SMA',
        mountingType: 'SMT',
        attributes: { vf: '0.5', vr: '40', if_avg: '3', diode_type: 'Schottky' },
        reorderLevel: 100,
      },
      {
        name: 'Schottky diode BAT54S',
        value: 'BAT54S',
        packageType: 'SOT-23',
        mountingType: 'SMT',
        attributes: { vf: '0.32', vr: '30', if_avg: '0.2', diode_type: 'Schottky' },
        description: 'Series pair — the usual input clamp on a signal pin.',
        reorderLevel: 100,
      },
      // The standard Zener ladder, 2.4 V to 39 V. `vr` carries the Zener
      // voltage, which is what the part is chosen by.
      ...family(
        {
          name: 'Zener diode',
          packageType: 'SOT-23',
          mountingType: 'SMT',
          attributes: { diode_type: 'Zener', if_avg: '0.25' },
          description: 'Reverse voltage here is the Zener voltage.',
          reorderLevel: 100,
        },
        ZENER_VOLTAGES,
      ),
      ...family(
        {
          name: 'Zener diode',
          packageType: 'DO-35',
          mountingType: 'THROUGH_HOLE',
          attributes: { diode_type: 'Zener', if_avg: '0.5' },
          description: 'Reverse voltage here is the Zener voltage.',
          reorderLevel: 50,
        },
        ZENER_VOLTAGES,
      ),
      {
        name: 'TVS diode SMAJ5.0A',
        value: 'SMAJ5.0A',
        packageType: 'SMA',
        mountingType: 'SMT',
        attributes: { vr: '5', if_avg: '1', diode_type: 'TVS' },
        reorderLevel: 50,
      },
      {
        name: 'Bridge rectifier KBP307',
        value: 'KBP307',
        packageType: 'KBP',
        mountingType: 'THROUGH_HOLE',
        attributes: { vf: '1.1', vr: '1000', if_avg: '3', diode_type: 'Bridge' },
        reorderLevel: 25,
      },
      // The 1N400x rectifier ladder, and its SMD equivalent the M-series —
      // same die, same ratings, different package.
      ...family(
        {
          name: 'Rectifier diode',
          packageType: 'DO-41',
          mountingType: 'THROUGH_HOLE',
          attributes: { vf: '1.1', if_avg: '1', diode_type: 'Rectifier' },
          reorderLevel: 100,
        },
        [
          ['1N4001', { vr: '50' }], ['1N4002', { vr: '100' }], ['1N4003', { vr: '200' }],
          ['1N4004', { vr: '400' }], ['1N4005', { vr: '600' }], ['1N4006', { vr: '800' }],
        ],
      ),
      ...family(
        {
          name: 'Rectifier diode, SMD',
          packageType: 'SMA',
          mountingType: 'SMT',
          attributes: { vf: '1.1', if_avg: '1', diode_type: 'Rectifier' },
          reorderLevel: 100,
        },
        [
          ['M1', { vr: '50' }], ['M4', { vr: '400' }], ['M7', { vr: '1000' }],
        ],
      ),
      // The SS1x/SS2x/SS3x Schottky ladder, pairing with the 1N581x THT parts.
      ...family(
        {
          name: 'Schottky diode, SMD',
          packageType: 'SMA',
          mountingType: 'SMT',
          attributes: { vf: '0.45', diode_type: 'Schottky' },
          reorderLevel: 100,
        },
        [
          ['SS14', { vr: '40', if_avg: '1' }], ['SS24', { vr: '40', if_avg: '2' }],
          ['SS26', { vr: '60', if_avg: '2' }], ['SS54', { vr: '40', if_avg: '5' }],
        ],
      ),
      ...family(
        {
          name: 'Schottky diode',
          packageType: 'DO-41',
          mountingType: 'THROUGH_HOLE',
          attributes: { vf: '0.45', diode_type: 'Schottky' },
          reorderLevel: 100,
        },
        [
          ['1N5817', { vr: '20', if_avg: '1' }], ['1N5818', { vr: '30', if_avg: '1' }],
          ['1N5822', { vr: '40', if_avg: '3' }],
        ],
      ),
      {
        name: 'TVS diode, through-hole',
        value: 'P6KE6V8A',
        packageType: 'DO-15',
        mountingType: 'THROUGH_HOLE',
        attributes: { vr: '6.8', if_avg: '1', diode_type: 'TVS' },
        reorderLevel: 25,
      },
    ],
  },

  {
    name: 'Transistors',
    description: 'Bipolar transistors and MOSFETs, signal through power',
    fields: [
      pick('polarity', 'Polarity', ['NPN', 'PNP', 'N-channel', 'P-channel'], true),
      num('v_max', 'Max collector/drain voltage', 'V', true),
      num('i_max', 'Max collector/drain current', 'A'),
      num('rds_on', 'RDS(on)', 'mΩ'),
      num('hfe', 'DC current gain', ''),
    ],
    components: [
      {
        name: 'NPN transistor 2N3904',
        value: '2N3904',
        packageType: 'TO-92',
        mountingType: 'THROUGH_HOLE',
        attributes: { polarity: 'NPN', v_max: '40', i_max: '0.2', hfe: '150' },
        reorderLevel: 100,
      },
      {
        name: 'PNP transistor 2N3906',
        value: '2N3906',
        packageType: 'TO-92',
        mountingType: 'THROUGH_HOLE',
        attributes: { polarity: 'PNP', v_max: '40', i_max: '0.2', hfe: '150' },
        reorderLevel: 100,
      },
      {
        name: 'NPN transistor BC547',
        value: 'BC547',
        packageType: 'TO-92',
        mountingType: 'THROUGH_HOLE',
        attributes: { polarity: 'NPN', v_max: '45', i_max: '0.1', hfe: '180' },
        reorderLevel: 100,
      },
      {
        name: 'PNP transistor BC557',
        value: 'BC557',
        packageType: 'TO-92',
        mountingType: 'THROUGH_HOLE',
        attributes: { polarity: 'PNP', v_max: '45', i_max: '0.1', hfe: '180' },
        reorderLevel: 100,
      },
      {
        name: 'NPN transistor 2N2222A',
        value: '2N2222A',
        packageType: 'TO-92',
        mountingType: 'THROUGH_HOLE',
        attributes: { polarity: 'NPN', v_max: '40', i_max: '0.8', hfe: '100' },
        reorderLevel: 100,
      },
      {
        name: 'NPN transistor MMBT3904',
        value: 'MMBT3904',
        packageType: 'SOT-23',
        mountingType: 'SMT',
        attributes: { polarity: 'NPN', v_max: '40', i_max: '0.2', hfe: '150' },
        reorderLevel: 200,
      },
      {
        name: 'NPN power transistor BD139',
        value: 'BD139',
        packageType: 'TO-126',
        mountingType: 'THROUGH_HOLE',
        attributes: { polarity: 'NPN', v_max: '80', i_max: '1.5', hfe: '40' },
        reorderLevel: 50,
      },
      {
        name: 'Darlington transistor TIP120',
        value: 'TIP120',
        packageType: 'TO-220',
        mountingType: 'THROUGH_HOLE',
        attributes: { polarity: 'NPN', v_max: '60', i_max: '5', hfe: '1000' },
        reorderLevel: 25,
      },
      {
        name: 'N-channel MOSFET IRF540N',
        value: 'IRF540N',
        packageType: 'TO-220',
        mountingType: 'THROUGH_HOLE',
        attributes: { polarity: 'N-channel', v_max: '100', i_max: '33', rds_on: '44' },
        reorderLevel: 25,
      },
      {
        name: 'Logic-level MOSFET IRLZ44N',
        value: 'IRLZ44N',
        packageType: 'TO-220',
        mountingType: 'THROUGH_HOLE',
        attributes: { polarity: 'N-channel', v_max: '55', i_max: '47', rds_on: '22' },
        description: 'Fully on from a 5 V logic gate, unlike the IRF540N.',
        reorderLevel: 25,
      },
      {
        name: 'N-channel MOSFET AO3400',
        value: 'AO3400',
        packageType: 'SOT-23',
        mountingType: 'SMT',
        attributes: { polarity: 'N-channel', v_max: '30', i_max: '5.7', rds_on: '28' },
        reorderLevel: 100,
      },
      {
        name: 'P-channel MOSFET AO3401',
        value: 'AO3401',
        packageType: 'SOT-23',
        mountingType: 'SMT',
        attributes: { polarity: 'P-channel', v_max: '30', i_max: '4', rds_on: '60' },
        description: 'Reverse-polarity protection on a supply input.',
        reorderLevel: 100,
      },
      // SOT-23 equivalents of the TO-92 small-signal parts above. Same
      // function, different package and therefore a different part number —
      // BC547 does not exist as an SMD, BC847 is what you order instead.
      {
        name: 'NPN transistor BC847',
        value: 'BC847',
        packageType: 'SOT-23',
        mountingType: 'SMT',
        attributes: { polarity: 'NPN', v_max: '45', i_max: '0.1', hfe: '180' },
        description: 'SMD equivalent of the BC547.',
        reorderLevel: 200,
      },
      {
        name: 'PNP transistor BC857',
        value: 'BC857',
        packageType: 'SOT-23',
        mountingType: 'SMT',
        attributes: { polarity: 'PNP', v_max: '45', i_max: '0.1', hfe: '180' },
        description: 'SMD equivalent of the BC557.',
        reorderLevel: 200,
      },
      {
        name: 'PNP transistor MMBT3906',
        value: 'MMBT3906',
        packageType: 'SOT-23',
        mountingType: 'SMT',
        attributes: { polarity: 'PNP', v_max: '40', i_max: '0.2', hfe: '150' },
        description: 'SMD equivalent of the 2N3906.',
        reorderLevel: 200,
      },
      {
        name: 'NPN transistor MMBT2222A',
        value: 'MMBT2222A',
        packageType: 'SOT-23',
        mountingType: 'SMT',
        attributes: { polarity: 'NPN', v_max: '40', i_max: '0.6', hfe: '100' },
        description: 'SMD equivalent of the 2N2222A.',
        reorderLevel: 200,
      },
      {
        name: 'N-channel MOSFET, DPAK',
        value: 'IRFR540N',
        packageType: 'TO-252 (DPAK)',
        mountingType: 'SMT',
        attributes: { polarity: 'N-channel', v_max: '100', i_max: '33', rds_on: '44' },
        description: 'Surface-mount equivalent of the IRF540N.',
        reorderLevel: 25,
      },
      {
        name: 'N-channel MOSFET, DPAK',
        value: 'AOD4184',
        packageType: 'TO-252 (DPAK)',
        mountingType: 'SMT',
        attributes: { polarity: 'N-channel', v_max: '40', i_max: '50', rds_on: '6' },
        reorderLevel: 25,
      },
      {
        name: 'N-channel MOSFET 2N7000',
        value: '2N7000',
        packageType: 'TO-92',
        mountingType: 'THROUGH_HOLE',
        attributes: { polarity: 'N-channel', v_max: '60', i_max: '0.2', rds_on: '5000' },
        description: 'Through-hole counterpart to the small SOT-23 switches.',
        reorderLevel: 100,
      },
    ],
  },

  {
    name: 'Integrated Circuits',
    description: 'Microcontrollers, regulators, op-amps, logic, memory and drivers',
    fields: [
      pick('family', 'Family', [
        'Microcontroller',
        'Linear regulator',
        'Switching regulator',
        'Op-amp / comparator',
        'Logic',
        'Memory',
        'Interface',
        'Driver',
        'Timer',
        'Real-time clock',
        'Sensor',
      ], true),
      num('vcc_min', 'Minimum supply', 'V'),
      num('vcc_max', 'Maximum supply', 'V'),
      num('pins', 'Pin count', ''),
    ],
    components: [
      {
        name: 'Microcontroller STM32F103C8T6',
        value: 'STM32F103C8T6',
        packageType: 'LQFP-48',
        mountingType: 'SMT',
        attributes: { family: 'Microcontroller', vcc_min: '2', vcc_max: '3.6', pins: '48' },
        reorderLevel: 25,
      },
      {
        name: 'Microcontroller ATmega328P',
        value: 'ATmega328P-PU',
        packageType: 'DIP-28',
        mountingType: 'THROUGH_HOLE',
        attributes: { family: 'Microcontroller', vcc_min: '1.8', vcc_max: '5.5', pins: '28' },
        reorderLevel: 25,
      },
      {
        name: 'Wi-Fi module ESP32-WROOM-32',
        value: 'ESP32-WROOM-32',
        packageType: 'Module',
        mountingType: 'SMT',
        attributes: { family: 'Microcontroller', vcc_min: '3', vcc_max: '3.6', pins: '38' },
        reorderLevel: 20,
      },
      {
        name: 'Microcontroller ATtiny85',
        value: 'ATtiny85-20PU',
        packageType: 'DIP-8',
        mountingType: 'THROUGH_HOLE',
        attributes: { family: 'Microcontroller', vcc_min: '2.7', vcc_max: '5.5', pins: '8' },
        reorderLevel: 25,
      },
      {
        name: 'Timer NE555',
        value: 'NE555P',
        packageType: 'DIP-8',
        mountingType: 'THROUGH_HOLE',
        attributes: { family: 'Timer', vcc_min: '4.5', vcc_max: '16', pins: '8' },
        reorderLevel: 50,
      },
      {
        name: 'Dual op-amp LM358',
        value: 'LM358',
        packageType: 'DIP-8',
        mountingType: 'THROUGH_HOLE',
        attributes: { family: 'Op-amp / comparator', vcc_min: '3', vcc_max: '32', pins: '8' },
        reorderLevel: 50,
      },
      {
        name: 'Quad op-amp LM324',
        value: 'LM324',
        packageType: 'DIP-14',
        mountingType: 'THROUGH_HOLE',
        attributes: { family: 'Op-amp / comparator', vcc_min: '3', vcc_max: '32', pins: '14' },
        reorderLevel: 50,
      },
      {
        name: 'JFET op-amp TL072',
        value: 'TL072',
        packageType: 'DIP-8',
        mountingType: 'THROUGH_HOLE',
        attributes: { family: 'Op-amp / comparator', vcc_min: '7', vcc_max: '36', pins: '8' },
        reorderLevel: 50,
      },
      {
        name: 'Quad comparator LM339',
        value: 'LM339',
        packageType: 'DIP-14',
        mountingType: 'THROUGH_HOLE',
        attributes: { family: 'Op-amp / comparator', vcc_min: '2', vcc_max: '36', pins: '14' },
        reorderLevel: 50,
      },
      {
        name: 'Linear regulator AMS1117-3.3',
        value: 'AMS1117-3.3',
        packageType: 'SOT-223',
        mountingType: 'SMT',
        attributes: { family: 'Linear regulator', vcc_min: '4.75', vcc_max: '15', pins: '3' },
        reorderLevel: 100,
      },
      {
        name: 'Linear regulator LM7805',
        value: 'LM7805',
        packageType: 'TO-220',
        mountingType: 'THROUGH_HOLE',
        attributes: { family: 'Linear regulator', vcc_min: '7', vcc_max: '35', pins: '3' },
        reorderLevel: 50,
      },
      {
        name: 'Linear regulator LM1117-3.3',
        value: 'LM1117-3.3',
        packageType: 'SOT-223',
        mountingType: 'SMT',
        attributes: { family: 'Linear regulator', vcc_min: '4.75', vcc_max: '15', pins: '3' },
        reorderLevel: 50,
      },
      {
        name: 'LDO regulator MCP1700-3302E',
        value: 'MCP1700-3302E',
        packageType: 'TO-92',
        mountingType: 'THROUGH_HOLE',
        attributes: { family: 'Linear regulator', vcc_min: '2.3', vcc_max: '6', pins: '3' },
        description: 'Low quiescent current — battery supplies.',
        reorderLevel: 50,
      },
      {
        name: 'Buck regulator LM2596S-ADJ',
        value: 'LM2596S-ADJ',
        packageType: 'TO-263',
        mountingType: 'SMT',
        attributes: { family: 'Switching regulator', vcc_min: '4.5', vcc_max: '40', pins: '5' },
        reorderLevel: 25,
      },
      {
        name: 'Shift register 74HC595',
        value: '74HC595',
        packageType: 'DIP-16',
        mountingType: 'THROUGH_HOLE',
        attributes: { family: 'Logic', vcc_min: '2', vcc_max: '6', pins: '16' },
        reorderLevel: 50,
      },
      {
        name: 'Shift register 74HC165',
        value: '74HC165',
        packageType: 'DIP-16',
        mountingType: 'THROUGH_HOLE',
        attributes: { family: 'Logic', vcc_min: '2', vcc_max: '6', pins: '16' },
        reorderLevel: 50,
      },
      {
        name: 'Hex inverter 74HC14',
        value: '74HC14',
        packageType: 'SOIC-14',
        mountingType: 'SMT',
        attributes: { family: 'Logic', vcc_min: '2', vcc_max: '6', pins: '14' },
        description: 'Schmitt-trigger inputs — debouncing and edge cleanup.',
        reorderLevel: 50,
      },
      {
        name: 'Decade counter CD4017',
        value: 'CD4017',
        packageType: 'DIP-16',
        mountingType: 'THROUGH_HOLE',
        attributes: { family: 'Logic', vcc_min: '3', vcc_max: '18', pins: '16' },
        reorderLevel: 25,
      },
      {
        name: 'Darlington array ULN2003A',
        value: 'ULN2003A',
        packageType: 'DIP-16',
        mountingType: 'THROUGH_HOLE',
        attributes: { family: 'Driver', vcc_min: '5', vcc_max: '50', pins: '16' },
        reorderLevel: 50,
      },
      {
        name: 'Motor driver L293D',
        value: 'L293D',
        packageType: 'DIP-16',
        mountingType: 'THROUGH_HOLE',
        attributes: { family: 'Driver', vcc_min: '4.5', vcc_max: '36', pins: '16' },
        reorderLevel: 25,
      },
      {
        name: 'Level shifter MAX232',
        value: 'MAX232',
        packageType: 'DIP-16',
        mountingType: 'THROUGH_HOLE',
        attributes: { family: 'Interface', vcc_min: '4.5', vcc_max: '5.5', pins: '16' },
        reorderLevel: 25,
      },
      {
        name: 'USB-serial bridge CH340G',
        value: 'CH340G',
        packageType: 'SOIC-16',
        mountingType: 'SMT',
        attributes: { family: 'Interface', vcc_min: '4', vcc_max: '5.5', pins: '16' },
        reorderLevel: 50,
      },
      {
        name: 'USB-serial bridge FT232RL',
        value: 'FT232RL',
        packageType: 'SSOP-28',
        mountingType: 'SMT',
        attributes: { family: 'Interface', vcc_min: '3.3', vcc_max: '5.25', pins: '28' },
        reorderLevel: 20,
      },
      {
        name: 'EEPROM 24LC256',
        value: '24LC256',
        packageType: 'DIP-8',
        mountingType: 'THROUGH_HOLE',
        attributes: { family: 'Memory', vcc_min: '2.5', vcc_max: '5.5', pins: '8' },
        reorderLevel: 25,
      },
      {
        name: 'EEPROM AT24C02',
        value: 'AT24C02',
        packageType: 'SOIC-8',
        mountingType: 'SMT',
        attributes: { family: 'Memory', vcc_min: '1.8', vcc_max: '5.5', pins: '8' },
        reorderLevel: 50,
      },
      {
        name: 'Flash memory W25Q32',
        value: 'W25Q32JVSSIQ',
        packageType: 'SOIC-8',
        mountingType: 'SMT',
        attributes: { family: 'Memory', vcc_min: '2.7', vcc_max: '3.6', pins: '8' },
        reorderLevel: 25,
      },
      {
        name: 'Real-time clock DS1307',
        value: 'DS1307',
        packageType: 'DIP-8',
        mountingType: 'THROUGH_HOLE',
        attributes: { family: 'Real-time clock', vcc_min: '4.5', vcc_max: '5.5', pins: '8' },
        reorderLevel: 25,
      },
      {
        name: 'Real-time clock DS3231',
        value: 'DS3231SN',
        packageType: 'SOIC-16',
        mountingType: 'SMT',
        attributes: { family: 'Real-time clock', vcc_min: '2.3', vcc_max: '5.5', pins: '16' },
        description: 'Temperature-compensated — holds time without a trim.',
        reorderLevel: 25,
      },
      {
        name: 'Temperature sensor DS18B20',
        value: 'DS18B20',
        packageType: 'TO-92',
        mountingType: 'THROUGH_HOLE',
        attributes: { family: 'Sensor', vcc_min: '3', vcc_max: '5.5', pins: '3' },
        reorderLevel: 25,
      },
      {
        name: 'Temperature/humidity sensor DHT22',
        value: 'DHT22',
        packageType: 'Module',
        mountingType: 'THROUGH_HOLE',
        attributes: { family: 'Sensor', vcc_min: '3.3', vcc_max: '6', pins: '4' },
        reorderLevel: 20,
      },
      // SOIC counterparts of the DIP parts above. The DIP part number does not
      // change package silently — NE555P is the DIP, NE555D the SOIC — so each
      // is its own component.
      ...family(
        {
          name: 'Timer NE555, SOIC',
          packageType: 'SOIC-8',
          mountingType: 'SMT',
          attributes: { family: 'Timer', vcc_min: '4.5', vcc_max: '16', pins: '8' },
          reorderLevel: 50,
        },
        ['NE555D'],
      ),
      {
        name: 'Dual op-amp LM358, SOIC',
        value: 'LM358D',
        packageType: 'SOIC-8',
        mountingType: 'SMT',
        attributes: { family: 'Op-amp / comparator', vcc_min: '3', vcc_max: '32', pins: '8' },
        reorderLevel: 50,
      },
      {
        name: 'Quad op-amp LM324, SOIC',
        value: 'LM324D',
        packageType: 'SOIC-14',
        mountingType: 'SMT',
        attributes: { family: 'Op-amp / comparator', vcc_min: '3', vcc_max: '32', pins: '14' },
        reorderLevel: 50,
      },
      {
        name: 'JFET op-amp TL072, SOIC',
        value: 'TL072D',
        packageType: 'SOIC-8',
        mountingType: 'SMT',
        attributes: { family: 'Op-amp / comparator', vcc_min: '7', vcc_max: '36', pins: '8' },
        reorderLevel: 50,
      },
      {
        name: 'Shift register 74HC595, SOIC',
        value: '74HC595D',
        packageType: 'SOIC-16',
        mountingType: 'SMT',
        attributes: { family: 'Logic', vcc_min: '2', vcc_max: '6', pins: '16' },
        reorderLevel: 50,
      },
      {
        name: 'Shift register 74HC165, SOIC',
        value: '74HC165D',
        packageType: 'SOIC-16',
        mountingType: 'SMT',
        attributes: { family: 'Logic', vcc_min: '2', vcc_max: '6', pins: '16' },
        reorderLevel: 50,
      },
      {
        name: 'Hex inverter 74HC14, DIP',
        value: '74HC14N',
        packageType: 'DIP-14',
        mountingType: 'THROUGH_HOLE',
        attributes: { family: 'Logic', vcc_min: '2', vcc_max: '6', pins: '14' },
        reorderLevel: 50,
      },
      {
        name: 'Darlington array ULN2003A, SOIC',
        value: 'ULN2003AD',
        packageType: 'SOIC-16',
        mountingType: 'SMT',
        attributes: { family: 'Driver', vcc_min: '5', vcc_max: '50', pins: '16' },
        reorderLevel: 50,
      },
      {
        name: 'Microcontroller ATmega328P, TQFP',
        value: 'ATmega328P-AU',
        packageType: 'TQFP-32',
        mountingType: 'SMT',
        attributes: { family: 'Microcontroller', vcc_min: '1.8', vcc_max: '5.5', pins: '32' },
        description: 'Surface-mount counterpart of the DIP-28 part.',
        reorderLevel: 25,
      },
      {
        name: 'Microcontroller ATtiny85, SOIC',
        value: 'ATtiny85-20SU',
        packageType: 'SOIC-8',
        mountingType: 'SMT',
        attributes: { family: 'Microcontroller', vcc_min: '2.7', vcc_max: '5.5', pins: '8' },
        reorderLevel: 25,
      },
      {
        name: 'EEPROM 24LC256, SOIC',
        value: '24LC256-SN',
        packageType: 'SOIC-8',
        mountingType: 'SMT',
        attributes: { family: 'Memory', vcc_min: '2.5', vcc_max: '5.5', pins: '8' },
        reorderLevel: 25,
      },
      {
        name: 'Real-time clock DS3231, DIP',
        value: 'DS3231N',
        packageType: 'DIP-16',
        mountingType: 'THROUGH_HOLE',
        attributes: { family: 'Real-time clock', vcc_min: '2.3', vcc_max: '5.5', pins: '16' },
        reorderLevel: 20,
      },
      // The regulator ladder, in both mountings. AMS1117 is SMD-only; the
      // through-hole equivalent at the same voltage is the LM1117T or 78xx.
      ...family(
        {
          name: 'Linear regulator AMS1117',
          packageType: 'SOT-223',
          mountingType: 'SMT',
          attributes: { family: 'Linear regulator', vcc_min: '4.75', vcc_max: '15', pins: '3' },
          reorderLevel: 100,
        },
        ['AMS1117-1.8', 'AMS1117-2.5', 'AMS1117-5.0'],
      ),
      ...family(
        {
          name: 'Linear regulator LM1117T',
          packageType: 'TO-220',
          mountingType: 'THROUGH_HOLE',
          attributes: { family: 'Linear regulator', vcc_min: '4.75', vcc_max: '15', pins: '3' },
          description: 'Through-hole counterpart of the AMS1117.',
          reorderLevel: 50,
        },
        ['LM1117T-1.8', 'LM1117T-2.5', 'LM1117T-3.3', 'LM1117T-5.0'],
      ),
      ...family(
        {
          name: 'Linear regulator 78xx',
          packageType: 'TO-220',
          mountingType: 'THROUGH_HOLE',
          attributes: { family: 'Linear regulator', vcc_min: '7', vcc_max: '35', pins: '3' },
          reorderLevel: 50,
        },
        ['LM7806', 'LM7809', 'LM7812', 'LM7815'],
      ),
      ...family(
        {
          name: 'Negative regulator 79xx',
          packageType: 'TO-220',
          mountingType: 'THROUGH_HOLE',
          attributes: { family: 'Linear regulator', pins: '3' },
          reorderLevel: 25,
        },
        ['LM7905', 'LM7912'],
      ),
    ],
  },

  {
    name: 'Connectors',
    description: 'Headers, terminal blocks, USB, power and board-to-wire connectors',
    fields: [
      pick('pitch', 'Pitch', ['1.00mm', '1.25mm', '1.27mm', '2.00mm', '2.54mm', '3.96mm', '5.08mm']),
      num('positions', 'Positions', '', true),
      pick('gender', 'Gender', ['Male', 'Female', 'Receptacle', 'Shrouded']),
      num('current', 'Current rating per pin', 'A'),
    ],
    components: [
      {
        name: 'Pin header, single row',
        value: '1x40',
        packageType: '2.54mm',
        mountingType: 'THROUGH_HOLE',
        attributes: { pitch: '2.54mm', positions: '40', gender: 'Male', current: '3' },
        description: 'Snapped to length as needed.',
        reorderLevel: 50,
      },
      {
        name: 'Pin header, double row',
        value: '2x20',
        packageType: '2.54mm',
        mountingType: 'THROUGH_HOLE',
        attributes: { pitch: '2.54mm', positions: '40', gender: 'Male', current: '3' },
        reorderLevel: 25,
      },
      {
        name: 'Female header, single row',
        value: '1x40 socket',
        packageType: '2.54mm',
        mountingType: 'THROUGH_HOLE',
        attributes: { pitch: '2.54mm', positions: '40', gender: 'Female', current: '3' },
        reorderLevel: 50,
      },
      {
        name: 'Box header, shrouded',
        value: '2x5',
        packageType: 'IDC 2.54mm',
        mountingType: 'THROUGH_HOLE',
        attributes: { pitch: '2.54mm', positions: '10', gender: 'Shrouded', current: '1' },
        description: 'Keyed — the usual SWD/ISP programming header.',
        reorderLevel: 25,
      },
      ...family(
        {
          name: 'JST-XH connector',
          packageType: 'JST-XH',
          mountingType: 'THROUGH_HOLE',
          attributes: { pitch: '2.54mm', positions: '2', gender: 'Male', current: '3' },
          reorderLevel: 50,
        },
        [
          ['2-pin', { positions: '2' }],
          ['3-pin', { positions: '3' }],
          ['4-pin', { positions: '4' }],
        ],
      ),
      ...family(
        {
          name: 'JST-PH connector',
          packageType: 'JST-PH',
          mountingType: 'THROUGH_HOLE',
          attributes: { pitch: '2.00mm', positions: '2', gender: 'Male', current: '2' },
          reorderLevel: 50,
        },
        [
          ['2-pin', { positions: '2' }],
          ['3-pin', { positions: '3' }],
        ],
      ),
      {
        name: 'Screw terminal block',
        value: '2-pos',
        packageType: '5.08mm',
        mountingType: 'THROUGH_HOLE',
        attributes: { pitch: '5.08mm', positions: '2', current: '10' },
        reorderLevel: 50,
      },
      {
        name: 'Screw terminal block',
        value: '3-pos',
        packageType: '5.08mm',
        mountingType: 'THROUGH_HOLE',
        attributes: { pitch: '5.08mm', positions: '3', current: '10' },
        reorderLevel: 50,
      },
      {
        name: 'USB Type-B socket',
        value: 'USB-B',
        packageType: 'Through-hole',
        mountingType: 'THROUGH_HOLE',
        attributes: { positions: '4', gender: 'Receptacle', current: '1.5' },
        reorderLevel: 25,
      },
      {
        name: 'USB Micro-B socket',
        value: 'USB Micro-B',
        packageType: 'SMD',
        mountingType: 'SMT',
        attributes: { positions: '5', gender: 'Receptacle', current: '1.5' },
        reorderLevel: 50,
      },
      {
        name: 'USB Type-C socket',
        value: 'USB-C 16P',
        packageType: 'SMD',
        mountingType: 'SMT',
        attributes: { positions: '16', gender: 'Receptacle', current: '3' },
        reorderLevel: 50,
      },
      {
        name: 'DC barrel jack',
        value: '5.5x2.1mm',
        packageType: 'Through-hole',
        mountingType: 'THROUGH_HOLE',
        attributes: { positions: '3', gender: 'Receptacle', current: '5' },
        reorderLevel: 25,
      },
      {
        name: 'RJ45 Ethernet jack',
        value: 'RJ45',
        packageType: 'Through-hole',
        mountingType: 'THROUGH_HOLE',
        attributes: { positions: '8', gender: 'Receptacle', current: '1' },
        reorderLevel: 20,
      },
      {
        name: 'Micro SD card socket',
        value: 'microSD',
        packageType: 'Push-push SMD',
        mountingType: 'SMT',
        attributes: { positions: '9', gender: 'Receptacle', current: '0.5' },
        reorderLevel: 20,
      },
      // The surface-mount half. Headers exist in both mountings at the same
      // pitch and position count, which is the point — the footprint changes,
      // the mating connector does not.
      ...family(
        {
          name: 'Pin header, single row, SMD',
          packageType: 'SMD 2.54mm',
          mountingType: 'SMT',
          attributes: { pitch: '2.54mm', gender: 'Male', current: '3' },
          reorderLevel: 25,
        },
        [
          ['1x4', { positions: '4' }], ['1x6', { positions: '6' }],
          ['1x8', { positions: '8' }], ['1x10', { positions: '10' }],
        ],
      ),
      ...family(
        {
          name: 'Pin header, single row',
          packageType: '2.00mm',
          mountingType: 'THROUGH_HOLE',
          attributes: { pitch: '2.00mm', gender: 'Male', current: '2' },
          reorderLevel: 25,
        },
        [
          ['1x4', { positions: '4' }], ['1x6', { positions: '6' }],
          ['1x8', { positions: '8' }], ['1x10', { positions: '10' }],
        ],
      ),
      {
        name: 'Box header, shrouded, SMD',
        value: '2x5 SMD',
        packageType: 'IDC 2.54mm SMD',
        mountingType: 'SMT',
        attributes: { pitch: '2.54mm', positions: '10', gender: 'Shrouded', current: '1' },
        reorderLevel: 20,
      },
      ...family(
        {
          name: 'JST-PH connector, SMD',
          packageType: 'JST-PH SMD',
          mountingType: 'SMT',
          attributes: { pitch: '2.00mm', gender: 'Male', current: '2' },
          reorderLevel: 25,
        },
        [
          ['2-pin SMD', { positions: '2' }], ['3-pin SMD', { positions: '3' }],
          ['4-pin SMD', { positions: '4' }],
        ],
      ),
      {
        name: 'FFC/FPC connector',
        value: '0.5mm 10-pos',
        packageType: 'SMD ZIF',
        mountingType: 'SMT',
        attributes: { pitch: '1.00mm', positions: '10', gender: 'Receptacle', current: '0.5' },
        description: 'Ribbon-cable socket for a display or camera flex.',
        reorderLevel: 20,
      },
      {
        name: 'Screw terminal block, SMD',
        value: '2-pos SMD',
        packageType: '3.50mm SMD',
        mountingType: 'SMT',
        attributes: { pitch: '3.96mm', positions: '2', current: '8' },
        reorderLevel: 25,
      },
    ],
  },

  {
    name: 'Crystals & Oscillators',
    description: 'Quartz crystals, MEMS oscillators and resonators',
    fields: [
      num('frequency', 'Frequency', 'MHz', true),
      num('load_cap', 'Load capacitance', 'pF'),
      num('stability', 'Frequency stability', 'ppm'),
      pick('osc_type', 'Type', ['Crystal', 'Oscillator', 'Resonator'], true),
    ],
    components: [
      {
        name: 'Watch crystal',
        value: '32.768kHz',
        packageType: 'Cylindrical 3x8',
        mountingType: 'THROUGH_HOLE',
        attributes: { frequency: '0.032768', load_cap: '12.5', stability: '20', osc_type: 'Crystal' },
        description: 'Real-time clock timebase.',
        reorderLevel: 50,
      },
      {
        name: 'Ceramic resonator',
        value: '16MHz',
        packageType: 'Through-hole 3-pin',
        mountingType: 'THROUGH_HOLE',
        attributes: { frequency: '16', stability: '5000', osc_type: 'Resonator' },
        description: 'Built-in load capacitors; looser than a crystal.',
        reorderLevel: 25,
      },
      {
        name: 'Crystal oscillator',
        value: '25MHz',
        packageType: 'SMD 5032',
        mountingType: 'SMT',
        attributes: { frequency: '25', stability: '50', osc_type: 'Oscillator' },
        description: 'Powered — drives a clock line directly.',
        reorderLevel: 20,
      },
      // The standard crystal frequencies, in both mountings. The odd-looking
      // ones are not arbitrary: 3.579545 is the NTSC colourburst and 11.0592
      // divides exactly to common UART baud rates, which is why they are
      // stocked at all.
      ...family(
        {
          name: 'Quartz crystal, SMD',
          packageType: 'SMD 3225',
          mountingType: 'SMT',
          attributes: { load_cap: '18', stability: '20', osc_type: 'Crystal' },
          reorderLevel: 50,
        },
        CRYSTAL_FREQUENCIES,
      ),
      ...family(
        {
          name: 'Quartz crystal',
          packageType: 'HC-49S',
          mountingType: 'THROUGH_HOLE',
          attributes: { load_cap: '20', stability: '30', osc_type: 'Crystal' },
          reorderLevel: 50,
        },
        CRYSTAL_FREQUENCIES,
      ),
      {
        name: 'Watch crystal, SMD',
        value: '32.768kHz SMD',
        packageType: 'SMD 3215',
        mountingType: 'SMT',
        attributes: { frequency: '0.032768', load_cap: '12.5', stability: '20', osc_type: 'Crystal' },
        reorderLevel: 50,
      },
    ],
  },

  {
    name: 'Optoelectronics',
    description: 'LEDs, displays, optocouplers and photodetectors',
    fields: [
      pick('colour', 'Colour', [
        'Red',
        'Green',
        'Blue',
        'Yellow',
        'White',
        'Orange',
        'Infrared',
        'RGB',
      ]),
      num('vf', 'Forward voltage', 'V'),
      num('if_typ', 'Typical forward current', 'mA'),
      num('intensity', 'Luminous intensity', 'mcd'),
    ],
    components: [
      ...family(
        {
          name: 'LED 5mm',
          packageType: '5mm',
          mountingType: 'THROUGH_HOLE',
          attributes: { colour: 'Red', vf: '2', if_typ: '20', intensity: '200' },
          reorderLevel: 100,
        },
        [
          ['Red', { colour: 'Red', vf: '2' }],
          ['Green', { colour: 'Green', vf: '2.2' }],
          ['Yellow', { colour: 'Yellow', vf: '2.1' }],
        ],
      ),
      {
        name: 'LED 5mm',
        value: 'Blue',
        packageType: '5mm',
        mountingType: 'THROUGH_HOLE',
        attributes: { colour: 'Blue', vf: '3.2', if_typ: '20', intensity: '400' },
        reorderLevel: 100,
      },
      {
        name: 'LED 5mm',
        value: 'White',
        packageType: '5mm',
        mountingType: 'THROUGH_HOLE',
        attributes: { colour: 'White', vf: '3.2', if_typ: '20', intensity: '800' },
        reorderLevel: 100,
      },
      ...family(
        {
          name: 'LED 3mm',
          packageType: '3mm',
          mountingType: 'THROUGH_HOLE',
          attributes: { colour: 'Red', vf: '2', if_typ: '20', intensity: '100' },
          reorderLevel: 100,
        },
        [
          ['Red', { colour: 'Red', vf: '2' }],
          ['Green', { colour: 'Green', vf: '2.2' }],
        ],
      ),
      ...family(
        {
          name: 'Chip LED',
          packageType: '0603',
          mountingType: 'SMT',
          attributes: { colour: 'Red', vf: '2', if_typ: '10', intensity: '60' },
          reorderLevel: 200,
        },
        [
          ['Red', { colour: 'Red', vf: '2' }],
          ['Green', { colour: 'Green', vf: '2.8' }],
          ['Blue', { colour: 'Blue', vf: '3' }],
          ['Yellow', { colour: 'Yellow', vf: '2.1' }],
        ],
      ),
      {
        name: 'Addressable LED WS2812B',
        value: 'WS2812B',
        packageType: '5050',
        mountingType: 'SMT',
        attributes: { colour: 'RGB', vf: '5', if_typ: '60' },
        reorderLevel: 100,
      },
      {
        name: 'Infrared emitter',
        value: '940nm',
        packageType: '5mm',
        mountingType: 'THROUGH_HOLE',
        attributes: { colour: 'Infrared', vf: '1.3', if_typ: '50' },
        reorderLevel: 50,
      },
      {
        name: 'IR receiver TSOP38238',
        value: 'TSOP38238',
        packageType: 'Through-hole 3-pin',
        mountingType: 'THROUGH_HOLE',
        attributes: { colour: 'Infrared', vf: '3.3', if_typ: '1' },
        description: '38 kHz demodulating remote-control receiver.',
        reorderLevel: 25,
      },
      {
        name: 'Optocoupler PC817',
        value: 'PC817',
        packageType: 'DIP-4',
        mountingType: 'THROUGH_HOLE',
        attributes: { colour: 'Infrared', vf: '1.2', if_typ: '20' },
        description: 'Mains-side isolation on a control input.',
        reorderLevel: 50,
      },
      {
        name: 'Photoresistor LDR',
        value: 'GL5516',
        packageType: '5mm',
        mountingType: 'THROUGH_HOLE',
        reorderLevel: 50,
      },
      {
        name: '7-segment display',
        value: '0.56in CC',
        packageType: 'Through-hole 4-digit',
        mountingType: 'THROUGH_HOLE',
        attributes: { colour: 'Red', vf: '2', if_typ: '20' },
        description: 'Common cathode.',
        reorderLevel: 20,
      },
      {
        name: 'OLED display module',
        value: '0.96in 128x64',
        packageType: 'Module',
        mountingType: 'THROUGH_HOLE',
        attributes: { colour: 'White', vf: '3.3' },
        description: 'SSD1306, I²C.',
        reorderLevel: 20,
      },
      // Chip LEDs in the other two packages that get stocked, so the same
      // colour is available wherever the board needs it.
      ...family(
        {
          name: 'Chip LED',
          packageType: '0805',
          mountingType: 'SMT',
          attributes: { if_typ: '20', intensity: '80' },
          reorderLevel: 200,
        },
        [
          ['Red', { colour: 'Red', vf: '2' }],
          ['Green', { colour: 'Green', vf: '2.8' }],
          ['Blue', { colour: 'Blue', vf: '3' }],
          ['Yellow', { colour: 'Yellow', vf: '2.1' }],
          ['White', { colour: 'White', vf: '3.2' }],
        ],
      ),
      ...family(
        {
          name: 'Chip LED',
          packageType: '1206',
          mountingType: 'SMT',
          attributes: { if_typ: '20', intensity: '120' },
          reorderLevel: 100,
        },
        [
          ['Red', { colour: 'Red', vf: '2' }],
          ['Green', { colour: 'Green', vf: '2.8' }],
          ['Blue', { colour: 'Blue', vf: '3' }],
          ['White', { colour: 'White', vf: '3.2' }],
        ],
      ),
      // ...and the THT colours the 5mm run was missing.
      ...family(
        {
          name: 'LED 3mm',
          packageType: '3mm',
          mountingType: 'THROUGH_HOLE',
          attributes: { if_typ: '20', intensity: '100' },
          reorderLevel: 100,
        },
        [
          ['Blue', { colour: 'Blue', vf: '3.2' }],
          ['Yellow', { colour: 'Yellow', vf: '2.1' }],
          ['White', { colour: 'White', vf: '3.2' }],
        ],
      ),
      {
        name: 'LED 5mm',
        value: 'Orange',
        packageType: '5mm',
        mountingType: 'THROUGH_HOLE',
        attributes: { colour: 'Orange', vf: '2.1', if_typ: '20', intensity: '200' },
        reorderLevel: 100,
      },
      {
        name: 'Optocoupler PC817, SMD',
        value: 'PC817 SMD',
        packageType: 'SOP-4',
        mountingType: 'SMT',
        attributes: { colour: 'Infrared', vf: '1.2', if_typ: '20' },
        reorderLevel: 50,
      },
      {
        name: 'Phototransistor',
        value: 'ALS-PT19',
        packageType: '0805',
        mountingType: 'SMT',
        attributes: { colour: 'Infrared', vf: '3.3', if_typ: '1' },
        reorderLevel: 25,
      },
    ],
  },

  {
    name: 'Electromechanical',
    description: 'Switches, relays, encoders, buzzers and fans',
    fields: [
      num('voltage', 'Voltage rating', 'V'),
      num('current', 'Current rating', 'A'),
      pick('actuation', 'Actuation', [
        'Momentary',
        'Latching',
        'Rotary',
        'Slide',
        'Toggle',
        'Coil',
        'None',
      ]),
      num('cycles', 'Rated cycles', ''),
    ],
    components: [
      {
        name: 'Tactile switch',
        value: '6x6mm',
        packageType: 'Through-hole 4-pin',
        mountingType: 'THROUGH_HOLE',
        attributes: { voltage: '12', current: '0.05', actuation: 'Momentary', cycles: '100000' },
        reorderLevel: 100,
      },
      {
        name: 'Tactile switch',
        value: '3x6mm SMD',
        packageType: 'SMD 2-pin',
        mountingType: 'SMT',
        attributes: { voltage: '12', current: '0.05', actuation: 'Momentary', cycles: '100000' },
        reorderLevel: 100,
      },
      {
        name: 'Push button',
        value: '12x12mm',
        packageType: 'Panel mount',
        mountingType: 'THROUGH_HOLE',
        attributes: { voltage: '24', current: '0.1', actuation: 'Momentary' },
        reorderLevel: 50,
      },
      {
        name: 'Slide switch SPDT',
        value: 'SS12D00',
        packageType: 'Through-hole 3-pin',
        mountingType: 'THROUGH_HOLE',
        attributes: { voltage: '50', current: '0.5', actuation: 'Slide' },
        reorderLevel: 50,
      },
      {
        name: 'Toggle switch SPST',
        value: 'MTS-101',
        packageType: 'Panel mount',
        mountingType: 'THROUGH_HOLE',
        attributes: { voltage: '250', current: '3', actuation: 'Toggle' },
        reorderLevel: 25,
      },
      {
        name: 'DIP switch',
        value: '4-position',
        packageType: 'DIP-8',
        mountingType: 'THROUGH_HOLE',
        attributes: { voltage: '24', current: '0.025', actuation: 'Slide' },
        reorderLevel: 25,
      },
      {
        name: 'Rotary encoder EC11',
        value: 'EC11',
        packageType: 'Panel mount',
        mountingType: 'THROUGH_HOLE',
        attributes: { voltage: '5', current: '0.01', actuation: 'Rotary', cycles: '30000' },
        description: 'With integral push switch.',
        reorderLevel: 25,
      },
      {
        name: 'Relay SPDT 5V',
        value: 'SRD-05VDC-SL-C',
        packageType: 'Through-hole',
        mountingType: 'THROUGH_HOLE',
        attributes: { voltage: '250', current: '10', actuation: 'Coil', cycles: '100000' },
        reorderLevel: 25,
      },
      {
        name: 'Relay SPDT 12V',
        value: 'SRD-12VDC-SL-C',
        packageType: 'Through-hole',
        mountingType: 'THROUGH_HOLE',
        attributes: { voltage: '250', current: '10', actuation: 'Coil', cycles: '100000' },
        reorderLevel: 25,
      },
      {
        name: 'Active buzzer',
        value: '5V active',
        packageType: '12mm through-hole',
        mountingType: 'THROUGH_HOLE',
        attributes: { voltage: '5', current: '0.03', actuation: 'None' },
        description: 'Self-oscillating — a DC level makes it sound.',
        reorderLevel: 25,
      },
      {
        name: 'Passive buzzer',
        value: '5V passive',
        packageType: '12mm through-hole',
        mountingType: 'THROUGH_HOLE',
        attributes: { voltage: '5', current: '0.03', actuation: 'None' },
        description: 'Needs a driven waveform; sets its own pitch.',
        reorderLevel: 25,
      },
      {
        name: 'Cooling fan',
        value: '40x40mm 12V',
        packageType: 'Panel mount',
        mountingType: 'THROUGH_HOLE',
        attributes: { voltage: '12', current: '0.1', actuation: 'None' },
        reorderLevel: 10,
      },
      // Surface-mount counterparts — only the 3x6 tactile switch existed.
      {
        name: 'Slide switch SPDT, SMD',
        value: 'SS12D00 SMD',
        packageType: 'SMD 3-pin',
        mountingType: 'SMT',
        attributes: { voltage: '50', current: '0.3', actuation: 'Slide' },
        reorderLevel: 50,
      },
      {
        name: 'DIP switch, SMD',
        value: '4-position SMD',
        packageType: 'SOIC-8',
        mountingType: 'SMT',
        attributes: { voltage: '24', current: '0.025', actuation: 'Slide' },
        reorderLevel: 25,
      },
      {
        name: 'Signal relay, SMD',
        value: 'G6K-2F-Y 5V',
        packageType: 'SMD',
        mountingType: 'SMT',
        attributes: { voltage: '30', current: '1', actuation: 'Coil', cycles: '100000' },
        description: 'Low-current signal switching, not mains.',
        reorderLevel: 20,
      },
      {
        name: 'Magnetic buzzer, SMD',
        value: '5V active SMD',
        packageType: 'SMD 8.5mm',
        mountingType: 'SMT',
        attributes: { voltage: '5', current: '0.03', actuation: 'None' },
        reorderLevel: 25,
      },
      {
        name: 'Rotary encoder, SMD',
        value: 'EC11 SMD',
        packageType: 'SMD',
        mountingType: 'SMT',
        attributes: { voltage: '5', current: '0.01', actuation: 'Rotary', cycles: '30000' },
        reorderLevel: 20,
      },
    ],
  },

  {
    name: 'Circuit Protection',
    description: 'Fuses, resettable fuses, varistors and thermistors',
    fields: [
      num('hold_current', 'Hold current', 'A'),
      num('voltage', 'Maximum voltage', 'V'),
      pick('protection_type', 'Type', [
        'Fuse',
        'Resettable fuse',
        'Varistor',
        'NTC thermistor',
        'PTC thermistor',
        'Gas discharge tube',
      ], true),
    ],
    components: [
      ...family(
        {
          name: 'Glass cartridge fuse',
          packageType: '5x20mm',
          mountingType: 'THROUGH_HOLE',
          attributes: { voltage: '250', protection_type: 'Fuse' },
          reorderLevel: 50,
        },
        [
          ['500mA', { hold_current: '0.5' }],
          ['1A', { hold_current: '1' }],
          ['2A', { hold_current: '2' }],
          ['5A', { hold_current: '5' }],
        ],
      ),
      ...family(
        {
          name: 'Resettable fuse (PPTC)',
          packageType: 'Radial',
          mountingType: 'THROUGH_HOLE',
          attributes: { voltage: '30', protection_type: 'Resettable fuse' },
          reorderLevel: 50,
        },
        [
          ['500mA', { hold_current: '0.5' }],
          ['1.1A', { hold_current: '1.1' }],
        ],
      ),
      {
        name: 'Metal oxide varistor',
        value: '275V',
        packageType: 'Disc 14mm',
        mountingType: 'THROUGH_HOLE',
        attributes: { voltage: '275', protection_type: 'Varistor' },
        description: 'Mains transient clamp across L-N.',
        reorderLevel: 25,
      },
      {
        name: 'NTC inrush limiter',
        value: '10R 5A',
        packageType: 'Disc 10mm',
        mountingType: 'THROUGH_HOLE',
        attributes: { hold_current: '5', voltage: '265', protection_type: 'NTC thermistor' },
        reorderLevel: 25,
      },
      {
        name: 'NTC temperature sensor',
        value: '10k B3950',
        packageType: 'Bead',
        mountingType: 'THROUGH_HOLE',
        attributes: { protection_type: 'NTC thermistor' },
        reorderLevel: 25,
      },
      // The surface-mount half, which was missing entirely.
      ...family(
        {
          name: 'Chip fuse',
          packageType: '1206',
          mountingType: 'SMT',
          attributes: { voltage: '63', protection_type: 'Fuse' },
          reorderLevel: 100,
        },
        [
          ['500mA', { hold_current: '0.5' }],
          ['1A', { hold_current: '1' }],
          ['2A', { hold_current: '2' }],
          ['3A', { hold_current: '3' }],
        ],
      ),
      ...family(
        {
          name: 'Resettable fuse (PPTC), chip',
          packageType: '1812',
          mountingType: 'SMT',
          attributes: { voltage: '16', protection_type: 'Resettable fuse' },
          reorderLevel: 100,
        },
        [
          ['500mA', { hold_current: '0.5' }],
          ['1.1A', { hold_current: '1.1' }],
          ['2A', { hold_current: '2' }],
        ],
      ),
      {
        name: 'Multilayer varistor',
        value: '26V',
        packageType: '0805',
        mountingType: 'SMT',
        attributes: { voltage: '26', protection_type: 'Varistor' },
        description: 'Low-voltage transient clamp on a signal or supply pin.',
        reorderLevel: 50,
      },
      {
        name: 'NTC temperature sensor, chip',
        value: '10k B3950',
        packageType: '0603',
        mountingType: 'SMT',
        attributes: { protection_type: 'NTC thermistor' },
        reorderLevel: 50,
      },
    ],
  },
];

/**
 * Closes every open-ended field.
 *
 * A category field declared as `number` or `text` renders as a free input on
 * the add-component form, which is how a catalogue acquires "50", "50V" and
 * "50 V" as three different voltage ratings for the same part. The values a
 * field can hold are already known — they are the ones the catalogue uses — so
 * each becomes a `select` over exactly those.
 *
 * Fields already declared `select` keep their curated options: those were
 * chosen to include values no seeded part happens to use yet, and narrowing
 * them to what is observed would quietly drop choices.
 *
 * A field no component fills stays as it was; a select needs at least one
 * option, and an empty dropdown is worse than a free input.
 */
function closeOpenFields(categories: CatalogueCategory[]): CatalogueCategory[] {
  return categories.map((category) => ({
    ...category,
    fields: category.fields.map((field) => {
      if (field.type === 'select') return field;

      const values = new Set<string>();
      for (const component of category.components) {
        const value = component.attributes?.[field.key];
        if (value) values.add(value);
      }
      if (values.size === 0) return field;

      // Numerically where the values are numbers, so the dropdown reads
      // 2.4, 3, 3.3, 10 rather than 10, 2.4, 3, 3.3.
      const options = [...values].sort((a, b) => {
        const x = Number(a);
        const y = Number(b);
        return Number.isFinite(x) && Number.isFinite(y) ? x - y : a.localeCompare(b);
      });

      return { ...field, type: 'select' as const, options };
    }),
  }));
}

export const CATALOGUE: CatalogueCategory[] = closeOpenFields(CATEGORIES);
