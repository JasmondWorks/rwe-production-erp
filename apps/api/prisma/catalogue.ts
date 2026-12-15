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

const num = (key: string, label: string, unit: string, required = false): CategoryField => ({
  key,
  label,
  type: 'number',
  unit,
  required,
});

const pick = (
  key: string,
  label: string,
  options: string[],
  required = false,
): CategoryField => ({ key, label, type: 'select', options, required });

const TOLERANCE = pick('tolerance', 'Tolerance', ['0.1%', '0.5%', '1%', '2%', '5%', '10%', '20%']);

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

export const CATALOGUE: CatalogueCategory[] = [
  {
    name: 'Resistors',
    description: 'Fixed resistors — thick film chip and through-hole carbon/metal film',
    fields: [
      TOLERANCE,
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
      ...family(
        {
          name: 'Chip resistor',
          packageType: '0603',
          mountingType: 'SMT',
          attributes: { tolerance: '1%', power: '1/10W', temp_coeff: '100' },
          reorderLevel: 1000,
        },
        [
          '1R', '10R', '22R', '33R', '47R', '100R', '150R', '220R', '330R', '470R',
          '680R', '1k', '1.5k', '2.2k', '3.3k', '4.7k', '6.8k', '10k', '22k', '33k',
          '47k', '100k', '220k', '470k', '1M',
        ],
      ),
      ...family(
        {
          name: 'Carbon film resistor',
          packageType: 'Axial 0.25W',
          mountingType: 'THROUGH_HOLE',
          attributes: { tolerance: '5%', power: '1/4W' },
          reorderLevel: 100,
        },
        ['100R', '220R', '330R', '470R', '1k', '2.2k', '4.7k', '10k', '47k', '100k'],
      ),
    ],
  },

  {
    name: 'Ceramic Capacitors',
    description: 'MLCC chip and through-hole ceramic capacitors',
    fields: [
      num('voltage', 'Voltage rating', 'V', true),
      pick('dielectric', 'Dielectric', ['C0G/NP0', 'X5R', 'X7R', 'X7S', 'Y5V']),
      TOLERANCE,
    ],
    components: [
      ...family(
        {
          name: 'Ceramic capacitor',
          packageType: '0603',
          mountingType: 'SMT',
          attributes: { voltage: '50', dielectric: 'C0G/NP0', tolerance: '5%' },
          reorderLevel: 500,
        },
        ['10pF', '22pF', '33pF', '47pF', '100pF', '220pF', '470pF', '1nF'],
      ),
      ...family(
        {
          name: 'Ceramic capacitor',
          packageType: '0603',
          mountingType: 'SMT',
          attributes: { voltage: '25', dielectric: 'X7R', tolerance: '10%' },
          reorderLevel: 1000,
        },
        ['10nF', '22nF', '47nF', '100nF', '220nF', '470nF'],
      ),
      ...family(
        {
          name: 'Ceramic capacitor',
          packageType: '0805',
          mountingType: 'SMT',
          attributes: { voltage: '16', dielectric: 'X5R', tolerance: '20%' },
          reorderLevel: 500,
        },
        ['1uF', '2.2uF', '4.7uF', '10uF', '22uF'],
      ),
      ...family(
        {
          name: 'Ceramic disc capacitor',
          packageType: 'Disc 5mm',
          mountingType: 'THROUGH_HOLE',
          attributes: { voltage: '50', dielectric: 'Y5V', tolerance: '20%' },
          reorderLevel: 100,
        },
        ['22pF', '100nF'],
      ),
    ],
  },

  {
    name: 'Electrolytic Capacitors',
    description: 'Aluminium electrolytic and tantalum capacitors — polarised',
    fields: [
      num('voltage', 'Voltage rating', 'V', true),
      TOLERANCE,
      num('esr', 'ESR', 'mΩ'),
      num('life_hours', 'Rated life at 105 °C', 'h'),
    ],
    components: [
      ...family(
        {
          name: 'Aluminium electrolytic capacitor',
          packageType: 'Radial 5mm',
          mountingType: 'THROUGH_HOLE',
          attributes: { voltage: '25', tolerance: '20%', life_hours: '2000' },
          reorderLevel: 100,
        },
        ['1uF', '4.7uF', '10uF', '22uF', '47uF', '100uF', '220uF'],
      ),
      ...family(
        {
          name: 'Aluminium electrolytic capacitor',
          packageType: 'Radial 8mm',
          mountingType: 'THROUGH_HOLE',
          attributes: { voltage: '35', tolerance: '20%', life_hours: '2000' },
          reorderLevel: 50,
        },
        ['470uF', '1000uF', '2200uF'],
      ),
      ...family(
        {
          name: 'Tantalum capacitor',
          packageType: 'Case A (1206)',
          mountingType: 'SMT',
          attributes: { voltage: '16', tolerance: '10%' },
          reorderLevel: 100,
        },
        ['1uF', '10uF'],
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
      ...family(
        {
          name: 'Power inductor',
          packageType: 'SMD 4x4mm',
          mountingType: 'SMT',
          attributes: { current: '1.5', tolerance: '20%', core: 'Shielded ferrite' },
          reorderLevel: 100,
        },
        [
          ['1uH', { current: '3.2', dcr: '35' }],
          ['2.2uH', { current: '2.4', dcr: '55' }],
          ['4.7uH', { current: '1.7', dcr: '95' }],
          ['10uH', { current: '1.2', dcr: '180' }],
          ['22uH', { current: '0.8', dcr: '380' }],
          ['47uH', { current: '0.55', dcr: '750' }],
          ['100uH', { current: '0.38', dcr: '1500' }],
        ],
      ),
      {
        name: 'Ferrite bead',
        value: '600R@100MHz',
        packageType: '0603',
        mountingType: 'SMT',
        attributes: { current: '0.5', dcr: '350', core: 'Ferrite' },
        description: 'Supply-rail noise suppression, not a filter inductor.',
        reorderLevel: 200,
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
      ...family(
        {
          name: 'Zener diode',
          packageType: 'SOT-23',
          mountingType: 'SMT',
          attributes: { vr: '0', diode_type: 'Zener', if_avg: '0.25' },
          description: 'Reverse voltage here is the Zener voltage.',
          reorderLevel: 100,
        },
        [
          ['BZX84-3V3', { vr: '3.3' }],
          ['BZX84-5V1', { vr: '5.1' }],
          ['BZX84-12', { vr: '12' }],
        ],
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
      ...family(
        {
          name: 'Quartz crystal',
          packageType: 'HC-49S',
          mountingType: 'THROUGH_HOLE',
          attributes: { frequency: '8', load_cap: '20', stability: '30', osc_type: 'Crystal' },
          reorderLevel: 50,
        },
        [
          ['8MHz', { frequency: '8' }],
          ['12MHz', { frequency: '12' }],
          ['16MHz', { frequency: '16' }],
          ['20MHz', { frequency: '20' }],
          ['25MHz', { frequency: '25' }],
        ],
      ),
      {
        name: 'Quartz crystal',
        value: '16MHz',
        packageType: 'SMD 3225',
        mountingType: 'SMT',
        attributes: { frequency: '16', load_cap: '18', stability: '20', osc_type: 'Crystal' },
        reorderLevel: 50,
      },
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
    ],
  },
];
