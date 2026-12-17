import { describe, expect, it } from 'vitest';

import { buildSku, firstFreeSku, skuVariant } from '../../src/modules/components/sku.js';
import { sku as skuSchema } from '@erp/contracts/shared/schemas';

describe('buildSku', () => {
  it.each([
    [{ category: 'Resistors', name: 'Film', value: '10k', packageType: '0603' }, 'RES-10K-0603'],
    [{ category: 'Resistors', name: 'Film', value: '4.7 kΩ' }, 'RES-4.7K'],
    [{ category: 'Resistors', name: 'Film', value: '10Ω' }, 'RES-10R'],
    [{ category: 'Capacitors', name: 'Cap', value: '10µF', packageType: '0805' }, 'CAP-10UF-0805'],
    [{ category: 'Hardware', name: 'M3 hex screw', value: null }, 'HAR-M3-HEX-SCREW'],
  ])('%o -> %s', (parts, expected) => {
    expect(buildSku(parts)).toBe(expected);
  });

  it('always fits the SKU format, even suffixed', () => {
    for (const parts of [
      { category: '—', name: 'x'.repeat(160) },
      { category: '电阻', name: '电阻' },
      { category: 'R', name: 'a' },
    ]) {
      expect(skuSchema.safeParse(buildSku(parts)).success).toBe(true);
      expect(skuSchema.safeParse(`${buildSku(parts)}-99`).success).toBe(true);
    }
  });
});

describe('buildSku with rating variants', () => {
  /**
   * The reason the variant exists: without it a 10k 0603 at 1% and at 5% are
   * one SKU, so the second part can never be created and the catalogue looks
   * like it is missing values when it is really missing a dimension.
   */
  it('separates two parts that differ only by rating', () => {
    const base = { category: 'Resistors', name: 'Chip resistor', value: '10k', packageType: '0603' };
    expect(buildSku({ ...base, variant: ['1%'] })).toBe('RES-10K-0603-1PCT');
    expect(buildSku({ ...base, variant: ['5%'] })).toBe('RES-10K-0603-5PCT');
    expect(buildSku({ ...base, variant: ['1%'] })).not.toBe(buildSku({ ...base, variant: ['5%'] }));
  });

  it('spells percent rather than dropping it as punctuation', () => {
    // Stripped as punctuation, 1% and 5% would read as a bare "1" and "5".
    expect(buildSku({ category: 'R', name: 'r', value: '1k', variant: ['0.1%'] })).toContain('0.1PCT');
  });

  it('keeps the unit, so 50 V does not read as the number 50', () => {
    expect(
      buildSku({ category: 'Electrolytic Capacitors', name: 'Cap', value: '100uF', packageType: 'Radial 5mm', variant: ['50V'] }),
    ).toBe('ELE-100UF-RADIAL-5MM-50V');
  });

  it('still fits the SKU format with every rating appended', () => {
    const sku = buildSku({
      category: 'Electrolytic Capacitors',
      name: 'Aluminium electrolytic capacitor',
      value: '4700uF',
      packageType: 'Radial 10mm',
      variant: ['63V', '20%'],
    });
    expect(skuSchema.safeParse(sku).success).toBe(true);
    expect(skuSchema.safeParse(`${sku}-99`).success).toBe(true);
  });

  it('is unchanged when no field discriminates', () => {
    const parts = { category: 'Resistors', name: 'Film', value: '10k', packageType: '0603' };
    expect(buildSku({ ...parts, variant: [] })).toBe(buildSku(parts));
  });
});

describe('skuVariant', () => {
  const fields = [
    { key: 'tolerance', label: 'Tolerance', type: 'select' as const, required: false, inSku: true, options: ['1%'] },
    { key: 'power', label: 'Power rating', type: 'select' as const, required: false, inSku: false, options: ['1/4W'] },
    { key: 'voltage', label: 'Voltage', type: 'select' as const, unit: 'V', required: false, inSku: true, options: ['50'] },
  ];

  it('takes only the fields marked inSku, in field order, with their unit', () => {
    expect(skuVariant(fields, { tolerance: '1%', power: '1/4W', voltage: '50' })).toEqual(['1%', '50V']);
  });

  it('skips a discriminating field that has no value', () => {
    expect(skuVariant(fields, { power: '1/4W' })).toEqual([]);
  });
});

describe('firstFreeSku', () => {
  it('numbers a clash', async () => {
    const taken = new Set(['RES-10K', 'RES-10K-2']);
    expect(await firstFreeSku('RES-10K', async (sku) => taken.has(sku))).toBe('RES-10K-3');
    expect(await firstFreeSku('RES-1K', async (sku) => taken.has(sku))).toBe('RES-1K');
  });
});
