import { describe, expect, it } from 'vitest';

import { CODE_PREFIX, subBatchCode } from '../../src/shared/utils/codes.js';

describe('subBatchCode', () => {
  it('derives from the run so a printed unit shows its lineage', () => {
    expect(subBatchCode('PB-2026-0007', 1)).toBe('PB-2026-0007-A');
    expect(subBatchCode('PB-2026-0007', 2)).toBe('PB-2026-0007-B');
    expect(subBatchCode('PB-2026-0007', 27)).toBe('PB-2026-0007-AA');
  });
});

describe('CODE_PREFIX', () => {
  it('keeps prefixes short and distinct — they go on a physical label', () => {
    const values = Object.values(CODE_PREFIX);
    expect(new Set(values).size).toBe(values.length);
    for (const prefix of values) {
      expect(prefix).toMatch(/^[A-Z]{2}$/);
    }
  });
});
