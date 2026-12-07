import { describe, expect, it } from 'vitest';

import {
  drawsFor,
  exhaustedAfter,
  maxUnitsFor,
  missingSources,
  requirementsFor,
  sequenceSuffix,
  shortfallsFor,
  type ActiveSource,
  type BomLine,
} from '../../src/shared/production/allocation.js';

const bom = (...lines: [string, number][]): BomLine[] =>
  lines.map(([componentId, qtyPerUnit]) => ({ componentId, qtyPerUnit }));

const sources = (...entries: [string, string, number][]): ActiveSource[] =>
  entries.map(([componentId, componentBatchId, qtyRemaining]) => ({
    componentId,
    componentBatchId,
    qtyRemaining,
  }));

describe('missingSources', () => {
  it('names components with no bag selected', () => {
    expect(
      missingSources(bom(['cap', 4], ['res', 2], ['mcu', 1]), sources(['cap', 'CB-1', 100])),
    ).toEqual(['res', 'mcu']);
  });

  it('is empty when every component has a bag', () => {
    expect(
      missingSources(bom(['cap', 4]), sources(['cap', 'CB-1', 100])),
    ).toEqual([]);
  });
});

describe('requirementsFor', () => {
  it('multiplies the BOM snapshot by units', () => {
    expect(requirementsFor(bom(['cap', 4], ['mcu', 1]), 100)).toEqual([
      { componentId: 'cap', qtyPerUnit: 4, required: 400 },
      { componentId: 'mcu', qtyPerUnit: 1, required: 100 },
    ]);
  });

  it('yields zero for zero units', () => {
    expect(requirementsFor(bom(['cap', 4]), 0)).toEqual([
      { componentId: 'cap', qtyPerUnit: 4, required: 0 },
    ]);
  });
});

describe('maxUnitsFor', () => {
  it('is bounded by whichever bag runs out first', () => {
    // cap: 1000/4 = 250. mcu: 90/1 = 90. The MCU bag binds.
    expect(
      maxUnitsFor(
        bom(['cap', 4], ['mcu', 1]),
        sources(['cap', 'CB-1', 1000], ['mcu', 'CB-2', 90]),
      ),
    ).toBe(90);
  });

  it('floors a partial unit — you cannot build most of a board', () => {
    expect(maxUnitsFor(bom(['cap', 4]), sources(['cap', 'CB-1', 10]))).toBe(2);
  });

  it('is 0 when a required component has no bag selected', () => {
    expect(
      maxUnitsFor(bom(['cap', 4], ['mcu', 1]), sources(['cap', 'CB-1', 1000])),
    ).toBe(0);
  });

  it('is 0 when a selected bag is empty', () => {
    expect(maxUnitsFor(bom(['cap', 4]), sources(['cap', 'CB-1', 0]))).toBe(0);
  });

  it('is null for an empty BOM — a product with no BOM cannot start a run', () => {
    expect(maxUnitsFor([], sources(['cap', 'CB-1', 100]))).toBeNull();
  });

  it('ignores bags for components not on the BOM', () => {
    expect(
      maxUnitsFor(bom(['cap', 1]), sources(['cap', 'CB-1', 7], ['other', 'CB-9', 0])),
    ).toBe(7);
  });
});

describe('shortfallsFor', () => {
  it('is empty when the selected bags cover the units', () => {
    expect(
      shortfallsFor(bom(['cap', 4]), sources(['cap', 'CB-1', 400]), 100),
    ).toEqual([]);
  });

  it('reports the exact missing quantity and the bag it came from', () => {
    expect(shortfallsFor(bom(['cap', 4]), sources(['cap', 'CB-1', 340]), 100)).toEqual([
      {
        componentId: 'cap',
        qtyPerUnit: 4,
        required: 400,
        componentBatchId: 'CB-1',
        available: 340,
        missing: 60,
      },
    ]);
  });

  it('reports a component with no bag as fully short', () => {
    expect(shortfallsFor(bom(['mcu', 1]), [], 50)).toEqual([
      {
        componentId: 'mcu',
        qtyPerUnit: 1,
        required: 50,
        componentBatchId: null,
        available: 0,
        missing: 50,
      },
    ]);
  });

  it('lists every short component, not just the first', () => {
    const result = shortfallsFor(
      bom(['a', 1], ['b', 1], ['c', 1]),
      sources(['a', 'CB-1', 1], ['b', 'CB-2', 100], ['c', 'CB-3', 3]),
      10,
    );
    expect(result.map((s) => s.componentId)).toEqual(['a', 'c']);
  });

  it('treats exactly-enough as covered', () => {
    expect(shortfallsFor(bom(['cap', 4]), sources(['cap', 'CB-1', 400]), 100)).toEqual([]);
  });
});

describe('drawsFor', () => {
  it('draws the full requirement from the one selected bag per component', () => {
    expect(
      drawsFor(
        bom(['cap', 4], ['mcu', 1]),
        sources(['cap', 'CB-1', 1000], ['mcu', 'CB-2', 500]),
        100,
      ),
    ).toEqual([
      { componentId: 'cap', componentBatchId: 'CB-1', qty: 400 },
      { componentId: 'mcu', componentBatchId: 'CB-2', qty: 100 },
    ]);
  });

  it('never splits one component across two bags', () => {
    const draws = drawsFor(bom(['cap', 4]), sources(['cap', 'CB-1', 1000]), 100);
    expect(draws).toHaveLength(1);
    expect(new Set(draws.map((d) => d.componentBatchId)).size).toBe(1);
  });

  it('throws rather than under-drawing when the caller skipped the check', () => {
    expect(() =>
      drawsFor(bom(['cap', 4]), sources(['cap', 'CB-1', 10]), 100),
    ).toThrow(/1 component\(s\) short/);
  });

  it('draws exactly the bag dry at the limit', () => {
    const units = maxUnitsFor(bom(['cap', 4]), sources(['cap', 'CB-1', 400]))!;
    expect(units).toBe(100);
    expect(drawsFor(bom(['cap', 4]), sources(['cap', 'CB-1', 400]), units)).toEqual([
      { componentId: 'cap', componentBatchId: 'CB-1', qty: 400 },
    ]);
  });
});

describe('exhaustedAfter', () => {
  it('names the bag that triggered the swap', () => {
    const active = sources(['cap', 'CB-1', 400], ['mcu', 'CB-2', 500]);
    const draws = drawsFor(bom(['cap', 4], ['mcu', 1]), active, 100);
    expect(exhaustedAfter(active, draws).map((s) => s.componentBatchId)).toEqual(['CB-1']);
  });

  it('is empty when every bag has stock left', () => {
    const active = sources(['cap', 'CB-1', 1000]);
    const draws = drawsFor(bom(['cap', 4]), active, 100);
    expect(exhaustedAfter(active, draws)).toEqual([]);
  });

  it('can name several bags at once', () => {
    const active = sources(['cap', 'CB-1', 400], ['mcu', 'CB-2', 100]);
    const draws = drawsFor(bom(['cap', 4], ['mcu', 1]), active, 100);
    expect(exhaustedAfter(active, draws).map((s) => s.componentBatchId).sort()).toEqual([
      'CB-1',
      'CB-2',
    ]);
  });
});

describe('sequenceSuffix', () => {
  it.each([
    [1, 'A'],
    [2, 'B'],
    [26, 'Z'],
    [27, 'AA'],
    [28, 'AB'],
    [52, 'AZ'],
    [53, 'BA'],
  ])('maps %i to %s', (sequence, expected) => {
    expect(sequenceSuffix(sequence)).toBe(expected);
  });

  it('rejects a sequence below 1', () => {
    expect(() => sequenceSuffix(0)).toThrow(/must be >= 1/);
  });
});

describe('maxUnitsFor and shortfallsFor never disagree', () => {
  it('units <= maxUnits is always coverable, and above it never is', () => {
    const lines = bom(['cap', 4], ['res', 2], ['mcu', 1]);
    const active = sources(['cap', 'CB-1', 83], ['res', 'CB-2', 41], ['mcu', 'CB-3', 19]);
    const limit = maxUnitsFor(lines, active)!;

    for (let units = 0; units <= limit + 5; units += 1) {
      const short = shortfallsFor(lines, active, units);
      if (units <= limit) {
        expect(short).toEqual([]);
        expect(() => drawsFor(lines, active, units)).not.toThrow();
      } else {
        expect(short.length).toBeGreaterThan(0);
        expect(() => drawsFor(lines, active, units)).toThrow();
      }
    }
  });
});
