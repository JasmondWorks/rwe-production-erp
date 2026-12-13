import { describe, expect, it } from 'vitest';

import { buildSku, firstFreeSku } from '../../src/modules/components/sku.js';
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

describe('firstFreeSku', () => {
  it('numbers a clash', async () => {
    const taken = new Set(['RES-10K', 'RES-10K-2']);
    expect(await firstFreeSku('RES-10K', async (sku) => taken.has(sku))).toBe('RES-10K-3');
    expect(await firstFreeSku('RES-1K', async (sku) => taken.has(sku))).toBe('RES-1K');
  });
});
