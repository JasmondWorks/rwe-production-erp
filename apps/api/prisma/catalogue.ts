/**
 * The system catalogue — the AXES a component is composed from, not a list of
 * finished parts.
 *
 * It used to enumerate ~1,500 components. That can never be complete: the
 * cross-product of value, package, tolerance, dielectric and voltage across
 * these twelve categories is roughly 20.8 million combinations, so whichever
 * variants are written down, the one somebody needs is the one that is
 * missing. Holding the axes instead makes every valid combination reachable,
 * and a component row exists only once someone has actually chosen one.
 *
 * `pnpm db:seed:components` writes these twelve categories with
 * `isSystem: true`. It creates no components at all.
 *
 * The axes are deliberately independent. Nothing here stops an 0603 being
 * paired with a 1 W rating, which no manufacturer makes — encoding each
 * maker's real combinations is the 20-million-row problem again, and an ERP
 * records what was actually bought rather than policing what could exist.
 */

import type { CategoryField } from '@erp/contracts/modules/categories/dtos/index';

export interface CatalogueCategory {
  name: string;
  description: string;
  /** The extra ratings the add-component form offers, each a closed list. */
  fields: CategoryField[];
  /** What a component here is called — a third axis, not derivable. */
  nameOptions: string[];
  /** The electrical values a component here may take. */
  valueOptions: string[];
  /** The packages it may come in. */
  packageOptions: string[];
}

// ---- standard value series ----------------------------------------------
// Passives come in the IEC 60063 preferred series, where each decade is split
// into 6, 12 or 24 steps. Hand-listing them is how a catalogue ends up with
// gaps, so they are generated.

/** 20% tolerance band — 6 steps per decade. */
const E6 = [1.0, 1.5, 2.2, 3.3, 4.7, 6.8];
/** 10% — 12 steps. */
const E12 = [1.0, 1.2, 1.5, 1.8, 2.2, 2.7, 3.3, 3.9, 4.7, 5.6, 6.8, 8.2];
/** 5% and tighter — 24 steps. */
const E24 = [
  1.0, 1.1, 1.2, 1.3, 1.5, 1.6, 1.8, 2.0, 2.2, 2.4, 2.7, 3.0,
  3.3, 3.6, 3.9, 4.3, 4.7, 5.1, 5.6, 6.2, 6.8, 7.5, 8.2, 9.1,
];

const RESISTOR_DECADES = [1, 10, 100, 1e3, 1e4, 1e5, 1e6];

/** The standard capacitor and semiconductor voltage ratings. */
const VOLTAGE_LADDER = [
  '2.5', '4', '6.3', '10', '16', '25', '35', '50', '63', '100',
  '160', '200', '250', '400', '450', '630', '1000',
];

/** 4.7 not 4.7000000000000002, and 10 not 10.0. */
const trim = (n: number): string => String(Number(n.toPrecision(3)));

/** 4700 -> "4.7k", 470 -> "470R", 1000000 -> "1M". */
function ohms(value: number): string {
  if (value >= 1e6) return `${trim(value / 1e6)}M`;
  if (value >= 1e3) return `${trim(value / 1e3)}k`;
  return `${trim(value)}R`;
}

/** Picofarads in, the conventional spelling out: 1e5 -> "100nF". */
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
 * Every value of `steps` across the given decades. The top is passed
 * separately because a decade list stops one step short of it: E24 from 1 to
 * 1e6 ends at 9.1M, not 10M.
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

export const CATALOGUE: CatalogueCategory[] = [
  {
    name: 'Resistors',
    description: 'Fixed resistors — thick film chip and through-hole carbon/metal film',
    fields: [
      { key: 'tolerance', label: 'Tolerance', type: 'select', required: false, inSku: true, options: ['0.1%', '0.5%', '1%', '2%', '5%', '10%', '20%'] },
      { key: 'power', label: 'Power rating', type: 'select', required: false, inSku: false, options: ['1/16W', '1/10W', '1/8W', '1/4W', '1/2W', '1W', '2W'] },
      { key: 'temp_coeff', label: 'Temperature coefficient', type: 'select', unit: 'ppm/°C', required: false, inSku: false, options: ['15', '25', '50', '100', '200', '250'] },
    ],
    nameOptions: ['Zero-ohm jumper', 'Chip resistor', 'Carbon film resistor', 'Metal film resistor'],
    valueOptions: ['0R', ...series(E24, RESISTOR_DECADES, ohms, 1e7)],
    packageOptions: ['0603', '0805', 'Axial 0.25W', '1206', 'Axial 1W'],
  },
  {
    name: 'Ceramic Capacitors',
    description: 'MLCC chip and through-hole ceramic capacitors',
    fields: [
      { key: 'voltage', label: 'Voltage rating', type: 'select', unit: 'V', required: true, inSku: true, options: VOLTAGE_LADDER },
      { key: 'dielectric', label: 'Dielectric', type: 'select', required: false, inSku: false, options: ['C0G/NP0', 'X5R', 'X7R', 'X7S', 'Y5V'] },
      { key: 'tolerance', label: 'Tolerance', type: 'select', required: false, inSku: false, options: ['0.1%', '0.5%', '1%', '2%', '5%', '10%', '20%'] },
    ],
    nameOptions: ['Ceramic capacitor', 'Ceramic disc capacitor', 'Multilayer ceramic capacitor, through-hole'],
    valueOptions: [...series(E12, [1, 10, 100], farads), ...series(E6, [1e3, 1e4, 1e5], farads, 1e6), '2.2uF', '4.7uF', '10uF', '22uF', '47uF', '100uF'],
    packageOptions: ['0603', '0805', '1206', 'Disc 5mm', 'Radial 2.54mm'],
  },
  {
    name: 'Electrolytic Capacitors',
    description: 'Aluminium electrolytic and tantalum capacitors — polarised',
    fields: [
      { key: 'voltage', label: 'Voltage rating', type: 'select', unit: 'V', required: true, inSku: true, options: VOLTAGE_LADDER },
      { key: 'tolerance', label: 'Tolerance', type: 'select', required: false, inSku: false, options: ['0.1%', '0.5%', '1%', '2%', '5%', '10%', '20%'] },
      { key: 'esr', label: 'ESR', type: 'select', unit: 'mΩ', required: false, inSku: false, options: ['25', '1500'] },
      { key: 'life_hours', label: 'Rated life at 105 °C', type: 'select', unit: 'h', required: false, inSku: false, options: ['2000'] },
    ],
    nameOptions: ['Aluminium electrolytic capacitor', 'Aluminium electrolytic capacitor, SMD', 'Tantalum capacitor', 'Polymer electrolytic capacitor'],
    valueOptions: [...series(E6, [1, 10, 100], (v) => `${trim(v)}uF`, 1000), '2200uF', '4700uF'],
    packageOptions: ['Radial 5mm', 'Radial 10mm', 'V-chip 6.3mm', 'Case A (1206)', 'Case B (2312)'],
  },
  {
    name: 'Inductors & Ferrites',
    description: 'Power inductors, RF chokes and ferrite beads',
    fields: [
      { key: 'current', label: 'Saturation current', type: 'select', unit: 'A', required: false, inSku: false, options: ['0.3', '0.5', '1.5', '2'] },
      { key: 'dcr', label: 'DC resistance', type: 'select', unit: 'mΩ', required: false, inSku: false, options: ['20', '350'] },
      { key: 'tolerance', label: 'Tolerance', type: 'select', required: false, inSku: false, options: ['0.1%', '0.5%', '1%', '2%', '5%', '10%', '20%'] },
      { key: 'core', label: 'Core', type: 'select', required: false, inSku: false, options: ['Ferrite', 'Iron powder', 'Air', 'Shielded ferrite'] },
    ],
    nameOptions: ['Power inductor', 'Radial power inductor', 'Axial RF choke', 'Ferrite bead', 'Ferrite bead, through-hole', 'Common-mode choke'],
    valueOptions: [...series(E6, [1, 10, 100], henries, 1e3), '30R@100MHz', '60R@100MHz', '120R@100MHz', '220R@100MHz', '600R@100MHz', '1k@100MHz'],
    packageOptions: ['SMD 4x4mm', 'Radial 8mm', 'Axial 0.25W', '0603', 'Axial lead', 'SMD 4532'],
  },
  {
    name: 'Diodes',
    description: 'Rectifier, Schottky, Zener, signal and TVS diodes',
    fields: [
      { key: 'vf', label: 'Forward voltage', type: 'select', unit: 'V', required: false, inSku: false, options: ['0.32', '0.45', '0.5', '0.72', '1.1', '1.2'] },
      { key: 'vr', label: 'Reverse voltage', type: 'select', unit: 'V', required: true, inSku: false, options: ['2.4', '2.7', '3', '3.3', '3.6', '3.9', '4.3', '4.7', '5', '5.1', '5.6', '6.2', '6.8', '7.5', '8.2', '9.1', '10', '11', '12', '13', '15', '16', '18', '20', '22', '24', '27', '30', '33', '36', '39', '40', '50', '60', '100', '200', '400', '600', '800', '1000'] },
      { key: 'if_avg', label: 'Average forward current', type: 'select', unit: 'A', required: false, inSku: false, options: ['0.2', '0.25', '0.3', '0.5', '1', '2', '3', '5'] },
      { key: 'diode_type', label: 'Diode type', type: 'select', required: true, inSku: false, options: ['Signal', 'Rectifier', 'Schottky', 'Zener', 'TVS', 'Bridge'] },
    ],
    nameOptions: ['Signal diode 1N4148', 'Signal diode 1N4148W', 'Rectifier diode 1N4007', 'Rectifier diode 1N5408', 'Schottky diode 1N5819', 'Schottky diode SS34', 'Schottky diode BAT54S', 'Zener diode', 'TVS diode SMAJ5.0A', 'Bridge rectifier KBP307', 'Rectifier diode', 'Rectifier diode, SMD', 'Schottky diode, SMD', 'Schottky diode', 'TVS diode, through-hole'],
    valueOptions: ['1N4148', '1N4148W', '1N4007', '1N5408', '1N5819', 'SS34', 'BAT54S', '2.4V', '2.7V', '3V', '3.3V', '3.6V', '3.9V', '4.3V', '4.7V', '5.1V', '5.6V', '6.2V', '6.8V', '7.5V', '8.2V', '9.1V', '10V', '11V', '12V', '13V', '15V', '16V', '18V', '20V', '22V', '24V', '27V', '30V', '33V', '36V', '39V', 'SMAJ5.0A', 'KBP307', '1N4001', '1N4002', '1N4003', '1N4004', '1N4005', '1N4006', 'M1', 'M4', 'M7', 'SS14', 'SS24', 'SS26', 'SS54', '1N5817', '1N5818', '1N5822', 'P6KE6V8A'],
    packageOptions: ['DO-35', 'SOD-123', 'DO-41', 'DO-201AD', 'SMA', 'SOT-23', 'KBP', 'DO-15'],
  },
  {
    name: 'Transistors',
    description: 'Bipolar transistors and MOSFETs, signal through power',
    fields: [
      { key: 'polarity', label: 'Polarity', type: 'select', required: true, inSku: false, options: ['NPN', 'PNP', 'N-channel', 'P-channel'] },
      { key: 'v_max', label: 'Max collector/drain voltage', type: 'select', unit: 'V', required: true, inSku: false, options: ['30', '40', '45', '55', '60', '80', '100'] },
      { key: 'i_max', label: 'Max collector/drain current', type: 'select', unit: 'A', required: false, inSku: false, options: ['0.1', '0.2', '0.6', '0.8', '1.5', '4', '5', '5.7', '33', '47', '50'] },
      { key: 'rds_on', label: 'RDS(on)', type: 'select', unit: 'mΩ', required: false, inSku: false, options: ['6', '22', '28', '44', '60', '5000'] },
      { key: 'hfe', label: 'DC current gain', type: 'select', required: false, inSku: false, options: ['40', '100', '150', '180', '1000'] },
    ],
    nameOptions: ['NPN transistor 2N3904', 'PNP transistor 2N3906', 'NPN transistor BC547', 'PNP transistor BC557', 'NPN transistor 2N2222A', 'NPN transistor MMBT3904', 'NPN power transistor BD139', 'Darlington transistor TIP120', 'N-channel MOSFET IRF540N', 'Logic-level MOSFET IRLZ44N', 'N-channel MOSFET AO3400', 'P-channel MOSFET AO3401', 'NPN transistor BC847', 'PNP transistor BC857', 'PNP transistor MMBT3906', 'NPN transistor MMBT2222A', 'N-channel MOSFET, DPAK', 'N-channel MOSFET 2N7000'],
    valueOptions: ['2N3904', '2N3906', 'BC547', 'BC557', '2N2222A', 'MMBT3904', 'BD139', 'TIP120', 'IRF540N', 'IRLZ44N', 'AO3400', 'AO3401', 'BC847', 'BC857', 'MMBT3906', 'MMBT2222A', 'IRFR540N', 'AOD4184', '2N7000'],
    packageOptions: ['TO-92', 'SOT-23', 'TO-126', 'TO-220', 'TO-252 (DPAK)'],
  },
  {
    name: 'Integrated Circuits',
    description: 'Microcontrollers, regulators, op-amps, logic, memory and drivers',
    fields: [
      { key: 'family', label: 'Family', type: 'select', required: true, inSku: false, options: ['Microcontroller', 'Linear regulator', 'Switching regulator', 'Op-amp / comparator', 'Logic', 'Memory', 'Interface', 'Driver', 'Timer', 'Real-time clock', 'Sensor'] },
      { key: 'vcc_min', label: 'Minimum supply', type: 'select', unit: 'V', required: false, inSku: false, options: ['1.8', '2', '2.3', '2.5', '2.7', '3', '3.3', '4', '4.5', '4.75', '5', '7'] },
      { key: 'vcc_max', label: 'Maximum supply', type: 'select', unit: 'V', required: false, inSku: false, options: ['3.6', '5.25', '5.5', '6', '15', '16', '18', '32', '35', '36', '40', '50'] },
      { key: 'pins', label: 'Pin count', type: 'select', required: false, inSku: false, options: ['3', '4', '5', '8', '14', '16', '28', '32', '38', '48'] },
    ],
    nameOptions: ['Microcontroller STM32F103C8T6', 'Microcontroller ATmega328P', 'Wi-Fi module ESP32-WROOM-32', 'Microcontroller ATtiny85', 'Timer NE555', 'Dual op-amp LM358', 'Quad op-amp LM324', 'JFET op-amp TL072', 'Quad comparator LM339', 'Linear regulator AMS1117-3.3', 'Linear regulator LM7805', 'Linear regulator LM1117-3.3', 'LDO regulator MCP1700-3302E', 'Buck regulator LM2596S-ADJ', 'Shift register 74HC595', 'Shift register 74HC165', 'Hex inverter 74HC14', 'Decade counter CD4017', 'Darlington array ULN2003A', 'Motor driver L293D', 'Level shifter MAX232', 'USB-serial bridge CH340G', 'USB-serial bridge FT232RL', 'EEPROM 24LC256', 'EEPROM AT24C02', 'Flash memory W25Q32', 'Real-time clock DS1307', 'Real-time clock DS3231', 'Temperature sensor DS18B20', 'Temperature/humidity sensor DHT22', 'Timer NE555, SOIC', 'Dual op-amp LM358, SOIC', 'Quad op-amp LM324, SOIC', 'JFET op-amp TL072, SOIC', 'Shift register 74HC595, SOIC', 'Shift register 74HC165, SOIC', 'Hex inverter 74HC14, DIP', 'Darlington array ULN2003A, SOIC', 'Microcontroller ATmega328P, TQFP', 'Microcontroller ATtiny85, SOIC', 'EEPROM 24LC256, SOIC', 'Real-time clock DS3231, DIP', 'Linear regulator AMS1117', 'Linear regulator LM1117T', 'Linear regulator 78xx', 'Negative regulator 79xx'],
    valueOptions: ['STM32F103C8T6', 'ATmega328P-PU', 'ESP32-WROOM-32', 'ATtiny85-20PU', 'NE555P', 'LM358', 'LM324', 'TL072', 'LM339', 'AMS1117-3.3', 'LM7805', 'LM1117-3.3', 'MCP1700-3302E', 'LM2596S-ADJ', '74HC595', '74HC165', '74HC14', 'CD4017', 'ULN2003A', 'L293D', 'MAX232', 'CH340G', 'FT232RL', '24LC256', 'AT24C02', 'W25Q32JVSSIQ', 'DS1307', 'DS3231SN', 'DS18B20', 'DHT22', 'NE555D', 'LM358D', 'LM324D', 'TL072D', '74HC595D', '74HC165D', '74HC14N', 'ULN2003AD', 'ATmega328P-AU', 'ATtiny85-20SU', '24LC256-SN', 'DS3231N', 'AMS1117-1.8', 'AMS1117-2.5', 'AMS1117-5.0', 'LM1117T-1.8', 'LM1117T-2.5', 'LM1117T-3.3', 'LM1117T-5.0', 'LM7806', 'LM7809', 'LM7812', 'LM7815', 'LM7905', 'LM7912'],
    packageOptions: ['LQFP-48', 'DIP-28', 'Module', 'DIP-8', 'DIP-14', 'SOT-223', 'TO-220', 'TO-92', 'TO-263', 'DIP-16', 'SOIC-14', 'SOIC-16', 'SSOP-28', 'SOIC-8', 'TQFP-32'],
  },
  {
    name: 'Connectors',
    description: 'Headers, terminal blocks, USB, power and board-to-wire connectors',
    fields: [
      { key: 'pitch', label: 'Pitch', type: 'select', required: false, inSku: false, options: ['1.00mm', '1.25mm', '1.27mm', '2.00mm', '2.54mm', '3.96mm', '5.08mm'] },
      { key: 'positions', label: 'Positions', type: 'select', required: true, inSku: false, options: ['2', '3', '4', '5', '6', '8', '9', '10', '16', '40'] },
      { key: 'gender', label: 'Gender', type: 'select', required: false, inSku: false, options: ['Male', 'Female', 'Receptacle', 'Shrouded'] },
      { key: 'current', label: 'Current rating per pin', type: 'select', unit: 'A', required: false, inSku: false, options: ['0.5', '1', '1.5', '2', '3', '5', '8', '10'] },
    ],
    nameOptions: ['Pin header, single row', 'Pin header, double row', 'Female header, single row', 'Box header, shrouded', 'JST-XH connector', 'JST-PH connector', 'Screw terminal block', 'USB Type-B socket', 'USB Micro-B socket', 'USB Type-C socket', 'DC barrel jack', 'RJ45 Ethernet jack', 'Micro SD card socket', 'Pin header, single row, SMD', 'Box header, shrouded, SMD', 'JST-PH connector, SMD', 'FFC/FPC connector', 'Screw terminal block, SMD'],
    valueOptions: ['1x40', '2x20', '1x40 socket', '2x5', '2-pin', '3-pin', '4-pin', '2-pos', '3-pos', 'USB-B', 'USB Micro-B', 'USB-C 16P', '5.5x2.1mm', 'RJ45', 'microSD', '1x4', '1x6', '1x8', '1x10', '2x5 SMD', '2-pin SMD', '3-pin SMD', '4-pin SMD', '0.5mm 10-pos', '2-pos SMD'],
    packageOptions: ['2.54mm', 'IDC 2.54mm', 'JST-XH', 'JST-PH', '5.08mm', 'Through-hole', 'SMD', 'Push-push SMD', 'SMD 2.54mm', '2.00mm', 'IDC 2.54mm SMD', 'JST-PH SMD', 'SMD ZIF', '3.50mm SMD'],
  },
  {
    name: 'Crystals & Oscillators',
    description: 'Quartz crystals, MEMS oscillators and resonators',
    fields: [
      { key: 'frequency', label: 'Frequency', type: 'select', unit: 'MHz', required: true, inSku: false, options: ['0.032768', '1.8432', '2', '3.2768', '3.579545', '4', '4.9152', '6', '7.3728', '8', '10', '11.0592', '12', '12.288', '14.7456', '16', '18.432', '20', '24', '25', '26', '27', '32', '40', '48'] },
      { key: 'load_cap', label: 'Load capacitance', type: 'select', unit: 'pF', required: false, inSku: false, options: ['12.5', '18', '20'] },
      { key: 'stability', label: 'Frequency stability', type: 'select', unit: 'ppm', required: false, inSku: false, options: ['20', '30', '50', '5000'] },
      { key: 'osc_type', label: 'Type', type: 'select', required: true, inSku: false, options: ['Crystal', 'Oscillator', 'Resonator'] },
    ],
    nameOptions: ['Watch crystal', 'Ceramic resonator', 'Crystal oscillator', 'Quartz crystal, SMD', 'Quartz crystal', 'Watch crystal, SMD'],
    valueOptions: ['32.768kHz', '16MHz', '25MHz', '1.8432MHz', '2MHz', '3.2768MHz', '3.579545MHz', '4MHz', '4.9152MHz', '6MHz', '7.3728MHz', '8MHz', '10MHz', '11.0592MHz', '12MHz', '12.288MHz', '14.7456MHz', '18.432MHz', '20MHz', '24MHz', '26MHz', '27MHz', '32MHz', '40MHz', '48MHz', '32.768kHz SMD'],
    packageOptions: ['Cylindrical 3x8', 'Through-hole 3-pin', 'SMD 5032', 'SMD 3225', 'HC-49S', 'SMD 3215'],
  },
  {
    name: 'Optoelectronics',
    description: 'LEDs, displays, optocouplers and photodetectors',
    fields: [
      { key: 'colour', label: 'Colour', type: 'select', required: false, inSku: false, options: ['Red', 'Green', 'Blue', 'Yellow', 'White', 'Orange', 'Infrared', 'RGB'] },
      { key: 'vf', label: 'Forward voltage', type: 'select', unit: 'V', required: false, inSku: false, options: ['1.2', '1.3', '2', '2.1', '2.2', '2.8', '3', '3.2', '3.3', '5'] },
      { key: 'if_typ', label: 'Typical forward current', type: 'select', unit: 'mA', required: false, inSku: false, options: ['1', '10', '20', '50', '60'] },
      { key: 'intensity', label: 'Luminous intensity', type: 'select', unit: 'mcd', required: false, inSku: false, options: ['60', '80', '100', '120', '200', '400', '800'] },
    ],
    nameOptions: ['LED 5mm', 'LED 3mm', 'Chip LED', 'Addressable LED WS2812B', 'Infrared emitter', 'IR receiver TSOP38238', 'Optocoupler PC817', 'Photoresistor LDR', '7-segment display', 'OLED display module', 'Optocoupler PC817, SMD', 'Phototransistor'],
    valueOptions: ['Red', 'Green', 'Yellow', 'Blue', 'White', 'WS2812B', '940nm', 'TSOP38238', 'PC817', 'GL5516', '0.56in CC', '0.96in 128x64', 'Orange', 'PC817 SMD', 'ALS-PT19'],
    packageOptions: ['5mm', '3mm', '0603', '5050', 'Through-hole 3-pin', 'DIP-4', 'Through-hole 4-digit', 'Module', '0805', '1206', 'SOP-4'],
  },
  {
    name: 'Electromechanical',
    description: 'Switches, relays, encoders, buzzers and fans',
    fields: [
      { key: 'voltage', label: 'Voltage rating', type: 'select', unit: 'V', required: false, inSku: false, options: VOLTAGE_LADDER },
      { key: 'current', label: 'Current rating', type: 'select', unit: 'A', required: false, inSku: false, options: ['0.01', '0.025', '0.03', '0.05', '0.1', '0.3', '0.5', '1', '3', '10'] },
      { key: 'actuation', label: 'Actuation', type: 'select', required: false, inSku: false, options: ['Momentary', 'Latching', 'Rotary', 'Slide', 'Toggle', 'Coil', 'None'] },
      { key: 'cycles', label: 'Rated cycles', type: 'select', required: false, inSku: false, options: ['30000', '100000'] },
    ],
    nameOptions: ['Tactile switch', 'Push button', 'Slide switch SPDT', 'Toggle switch SPST', 'DIP switch', 'Rotary encoder EC11', 'Relay SPDT 5V', 'Relay SPDT 12V', 'Active buzzer', 'Passive buzzer', 'Cooling fan', 'Slide switch SPDT, SMD', 'DIP switch, SMD', 'Signal relay, SMD', 'Magnetic buzzer, SMD', 'Rotary encoder, SMD'],
    valueOptions: ['6x6mm', '3x6mm SMD', '12x12mm', 'SS12D00', 'MTS-101', '4-position', 'EC11', 'SRD-05VDC-SL-C', 'SRD-12VDC-SL-C', '5V active', '5V passive', '40x40mm 12V', 'SS12D00 SMD', '4-position SMD', 'G6K-2F-Y 5V', '5V active SMD', 'EC11 SMD'],
    packageOptions: ['Through-hole 4-pin', 'SMD 2-pin', 'Panel mount', 'Through-hole 3-pin', 'DIP-8', 'Through-hole', '12mm through-hole', 'SMD 3-pin', 'SOIC-8', 'SMD', 'SMD 8.5mm'],
  },
  {
    name: 'Circuit Protection',
    description: 'Fuses, resettable fuses, varistors and thermistors',
    fields: [
      { key: 'hold_current', label: 'Hold current', type: 'select', unit: 'A', required: false, inSku: false, options: ['0.5', '1', '1.1', '2', '3', '5'] },
      { key: 'voltage', label: 'Maximum voltage', type: 'select', unit: 'V', required: false, inSku: false, options: ['16', '26', '30', '63', '250', '265', '275'] },
      { key: 'protection_type', label: 'Type', type: 'select', required: true, inSku: false, options: ['Fuse', 'Resettable fuse', 'Varistor', 'NTC thermistor', 'PTC thermistor', 'Gas discharge tube'] },
    ],
    nameOptions: ['Glass cartridge fuse', 'Resettable fuse (PPTC)', 'Metal oxide varistor', 'NTC inrush limiter', 'NTC temperature sensor', 'Chip fuse', 'Resettable fuse (PPTC), chip', 'Multilayer varistor', 'NTC temperature sensor, chip'],
    valueOptions: ['500mA', '1A', '2A', '5A', '1.1A', '275V', '10R 5A', '10k B3950', '3A', '26V'],
    packageOptions: ['5x20mm', 'Radial', 'Disc 14mm', 'Disc 10mm', 'Bead', '1206', '1812', '0805', '0603'],
  },
];
