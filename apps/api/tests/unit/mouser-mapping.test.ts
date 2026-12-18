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

  it('prefers a structured attribute over the description when both are present', () => {
    // A richer API tier may one day send both; structured data must win, since
    // it is the thing Mouser itself says is authoritative.
    const part = normaliseMouserPart({
      ManufacturerPartNumber: 'RC0603FR-0710KL',
      Category: 'Resistors',
      Description: 'Chip Resistor 0603, 10kOhms, 1%, 1/10W',
      ProductAttributes: [{ AttributeName: 'Resistance', AttributeValue: '22 kOhms' }],
    });
    expect(part.value).toBe('22k');
  });

  describe('falling back to the description', () => {
    /**
     * This is the shape that actually comes back on a standard Search API key:
     * `ProductAttributes` carries only packaging facts (`Packaging`, `Standard
     * Pack Qty`) — resistance, tolerance, power, voltage and package are
     * nowhere in it, on either the keyword or the part-number endpoint. They
     * ARE in `Description`, which is why this fallback exists at all. Captured
     * from five live calls rather than guessed.
     */
    it('reads a resistor out of its description', () => {
      const part = normaliseMouserPart({
        ManufacturerPartNumber: 'RC0603FR-0710KL',
        Manufacturer: 'YAGEO',
        Category: 'Thick Film Resistors - SMD',
        Description:
          'Thick Film Resistors - SMD General Purpose Chip Resistor 0603, 10kOhms, 1%, 1/10W',
        ProductAttributes: [
          { AttributeName: 'Packaging', AttributeValue: 'Reel' },
          { AttributeName: 'Standard Pack Qty', AttributeValue: '5000' },
        ],
      });
      expect(part).toMatchObject({
        categoryName: 'Resistors',
        value: '10k',
        packageType: '0603',
        attributes: { tolerance: '1%', power: '1/10W' },
      });
    });

    it('reads a ceramic capacitor, where the voltage comes before the value', () => {
      const part = normaliseMouserPart({
        ManufacturerPartNumber: 'CC0603MRY5V9BB104',
        Category: 'Multilayer Ceramic Capacitors MLCC - SMD/SMT',
        Description: 'Multilayer Ceramic Capacitors MLCC - SMD/SMT 50 V 0.1uF Y5V 0603 20%',
        ProductAttributes: [{ AttributeName: 'Packaging', AttributeValue: 'Reel' }],
      });
      expect(part).toMatchObject({
        categoryName: 'Ceramic Capacitors',
        value: '0.1uF',
        packageType: '0603',
        attributes: { tolerance: '20%', voltage: '50', dielectric: 'Y5V' },
      });
    });

    it('reads an electrolytic capacitor, and does not mistake its case size for a package', () => {
      const part = normaliseMouserPart({
        ManufacturerPartNumber: 'MAL219056471E3',
        Category: 'Aluminium Electrolytic Capacitors - Radial Leaded',
        Description: 'Aluminium Electrolytic Capacitors - Radial Leaded 470uF 25V 20% 10 x 16',
        ProductAttributes: [{ AttributeName: 'Packaging', AttributeValue: 'Bulk' }],
      });
      expect(part.categoryName).toBe('Electrolytic Capacitors');
      expect(part.value).toBe('470uF');
      expect(part.attributes).toMatchObject({ tolerance: '20%', voltage: '25' });
      // "10 x 16" is a case dimension, not a package code this system has — left
      // blank for a person to choose rather than guessed.
      expect(part.packageType).toBeNull();
    });

    it("moves a transistor's voltage onto v_max, not the generic voltage key", () => {
      // applySuggestion on the form reads part.attributes[field.key], and a
      // transistor's field is v_max — this caught the rating landing under
      // the wrong name and being silently unused.
      const part = normaliseMouserPart({
        ManufacturerPartNumber: '2N3904',
        Category: 'Bipolar Transistors - BJT',
        Description: 'Bipolar Transistors - BJT TO-92,NPN,0.2A,60V,GenPur',
        ProductAttributes: [{ AttributeName: 'Packaging', AttributeValue: 'Ammo Pack' }],
      });
      expect(part.categoryName).toBe('Transistors');
      expect(part.packageType).toBe('TO-92');
      expect(part.attributes).toEqual({ v_max: '60' });
      expect(part.attributes.voltage).toBeUndefined();
    });

    it('finds nothing to add when the description is just the category name', () => {
      const part = normaliseMouserPart({
        ManufacturerPartNumber: 'NE555',
        Category: 'Timers & Support Products',
        Description: 'Timers & Support Products',
        ProductAttributes: [],
      });
      expect(part.categoryName).toBe('Integrated Circuits');
      // No electrical value in an IC's description either — its part number
      // is the value, same as when there is no description at all.
      expect(part.value).toBe('NE555');
      expect(part.packageType).toBeNull();
      expect(part.attributes).toEqual({});
    });
  });

  describe('remapVoltage', () => {
    it('leaves a capacitor or protection device on the generic voltage key', () => {
      const part = normaliseMouserPart({
        ManufacturerPartNumber: 'X',
        Category: 'Ceramic Capacitors',
        ProductAttributes: [{ AttributeName: 'Voltage Rating', AttributeValue: '50 V' }],
      });
      expect(part.attributes.voltage).toBe('50 V');
    });

    it("does not invent a voltage field for a category that has none", () => {
      // Resistors have no voltage rating at all; a stray guess must not
      // conjure a field the category does not ask for.
      const part = normaliseMouserPart({
        ManufacturerPartNumber: 'X',
        Category: 'Resistors',
        ProductAttributes: [{ AttributeName: 'Voltage Rating', AttributeValue: '50 V' }],
      });
      expect(part.attributes.voltage).toBeUndefined();
      expect(part.attributes.v_max).toBeUndefined();
    });
  });
});
