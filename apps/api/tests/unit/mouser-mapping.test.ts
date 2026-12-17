import { describe, expect, it } from 'vitest';

import {
  normaliseCapacitance,
  normaliseMouserPart,
  normaliseResistance,
  normaliseTolerance,
} from '../../src/modules/parts-lookup/mouser.mapping.js';

/**
 * The mapping is the risky half of the lookup: Mouser's attribute names and
 * units vary by manufacturer, so these are recorded shapes rather than a
 * guarantee. They exist to pin the normalisation, because a value that does
 * not match the category's own option set cannot be pre-filled at all — the
 * dropdown has nothing to select — and that failure is silent.
 */
describe('unit normalisation', () => {
  it.each([
    ['10 kOhms', '10k'],
    ['4.7 Ohms', '4.7R'],
    ['1 MOhms', '1M'],
    ['100Ohms', '100R'],
    ['470 kOhms', '470k'],
  ])('resistance %s -> %s', (raw, expected) => {
    expect(normaliseResistance(raw)).toBe(expected);
  });

  it.each([
    ['100 nF', '100nF'],
    ['10 µF', '10uF'],
    ['22 pF', '22pF'],
    ['4.7uF', '4.7uF'],
  ])('capacitance %s -> %s', (raw, expected) => {
    expect(normaliseCapacitance(raw)).toBe(expected);
  });

  it('drops the plus-or-minus from a tolerance', () => {
    expect(normaliseTolerance('±1%')).toBe('1%');
    expect(normaliseTolerance('5%')).toBe('5%');
  });

  it('leaves anything it does not recognise alone rather than mangling it', () => {
    expect(normaliseResistance('see datasheet')).toBe('see datasheet');
    expect(normaliseCapacitance('')).toBe('');
  });
});

describe('normaliseMouserPart', () => {
  it('maps a chip resistor onto the compose form', () => {
    expect(
      normaliseMouserPart({
        ManufacturerPartNumber: 'RC0603FR-0710KL',
        Manufacturer: 'Yageo',
        Description: 'Thick Film Resistors - SMD 10K OHM 1%',
        DataSheetUrl: 'https://example.test/rc0603.pdf',
        Category: 'Chip Resistor - Surface Mount',
        ProductAttributes: [
          { AttributeName: 'Resistance', AttributeValue: '10 kOhms' },
          { AttributeName: 'Tolerance', AttributeValue: '±1%' },
          { AttributeName: 'Power Rating', AttributeValue: '100 mW' },
          { AttributeName: 'Package / Case', AttributeValue: '0603' },
          { AttributeName: 'Mounting Style', AttributeValue: 'Surface Mount' },
        ],
      }),
    ).toEqual({
      mpn: 'RC0603FR-0710KL',
      manufacturer: 'Yageo',
      description: 'Thick Film Resistors - SMD 10K OHM 1%',
      datasheetUrl: 'https://example.test/rc0603.pdf',
      categoryName: 'Resistors',
      value: '10k',
      packageType: '0603',
      mountingType: 'SMT',
      attributes: { tolerance: '1%', power: '100 mW' },
    });
  });

  it('uses the part number as the value where there is no electrical one', () => {
    const part = normaliseMouserPart({
      ManufacturerPartNumber: 'NE555P',
      Category: 'Timers & Support Products',
      ProductAttributes: [{ AttributeName: 'Mounting Style', AttributeValue: 'Through Hole' }],
    });
    // A semiconductor's identity IS its part number.
    expect(part.value).toBe('NE555P');
    expect(part.mountingType).toBe('THROUGH_HOLE');
  });

  it.each([
    ['Aluminum Electrolytic Capacitors', 'Electrolytic Capacitors'],
    ['Ceramic Capacitors', 'Ceramic Capacitors'],
    ['Thermistors', 'Circuit Protection'],
    ['Chip Resistor - Surface Mount', 'Resistors'],
    ['Standard LEDs - SMD', 'Optoelectronics'],
    ['Headers & Wire Housings', 'Connectors'],
    ['Crystals', 'Crystals & Oscillators'],
    // Mouser pluralises nearly everything, which is how the LED rule was
    // originally written \bled\b and silently matched nothing.
    ['Thyristors', 'Transistors'],
    ['EEPROM', 'Integrated Circuits'],
    ['Real Time Clock', 'Integrated Circuits'],
    ['Microcontrollers - MCU', 'Integrated Circuits'],
    ['Inductors, Coils, Chokes', 'Inductors & Ferrites'],
    ['PTC Resettable Fuses', 'Circuit Protection'],
  ])('reads %s as %s', (mouserCategory, expected) => {
    // Order matters in the rules: electrolytic must not be caught by the
    // ceramic rule, and thermistor must not be caught by the resistor one.
    expect(normaliseMouserPart({ Category: mouserCategory }).categoryName).toBe(expected);
  });

  it('admits when it cannot place a category rather than guessing', () => {
    expect(normaliseMouserPart({ Category: 'Enclosures' }).categoryName).toBeNull();
  });

  it('keeps the first of several voltage attributes', () => {
    const part = normaliseMouserPart({
      ManufacturerPartNumber: 'X',
      ProductAttributes: [
        { AttributeName: 'Voltage Rating', AttributeValue: '50 V' },
        { AttributeName: 'Voltage Rating DC', AttributeValue: '63 V' },
      ],
    });
    expect(part.attributes.voltage).toBe('50 V');
  });

  it('survives a part with no attributes at all', () => {
    const part = normaliseMouserPart({ ManufacturerPartNumber: 'ABC' });
    expect(part).toMatchObject({ mpn: 'ABC', categoryName: null, attributes: {} });
  });
});
