import { describe, expect, it } from 'vitest';

import {
  drawsFor,
  exhaustedAfter,
  maxUnitsFor,
  missingSources,
  requirementsFor,
  requirementsWithDamage,
  sequenceSuffix,
  spentSources,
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
      { componentId: 'cap', componentBatchId: 'CB-1', qty: 400, qtyForUnits: 400, qtyDamaged: 0 },
      { componentId: 'mcu', componentBatchId: 'CB-2', qty: 100, qtyForUnits: 100, qtyDamaged: 0 },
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
      { componentId: 'cap', componentBatchId: 'CB-1', qty: 400, qtyForUnits: 400, qtyDamaged: 0 },
    ]);
  });
});

describe('exhaustedAfter', () => {
  const b = bom(['cap', 4], ['mcu', 1]);

  it('names the bag that triggered the swap', () => {
    const active = sources(['cap', 'CB-1', 400], ['mcu', 'CB-2', 500]);
    const draws = drawsFor(b, active, 100);
    expect(exhaustedAfter(b, active, draws).map((s) => s.componentBatchId)).toEqual([
      'CB-1',
    ]);
  });

  it('is empty when every bag has stock left', () => {
    const active = sources(['cap', 'CB-1', 1000]);
    const draws = drawsFor(bom(['cap', 4]), active, 100);
    expect(exhaustedAfter(bom(['cap', 4]), active, draws)).toEqual([]);
  });

  it('can name several bags at once', () => {
    const active = sources(['cap', 'CB-1', 400], ['mcu', 'CB-2', 100]);
    const draws = drawsFor(b, active, 100);
    expect(
      exhaustedAfter(b, active, draws).map((s) => s.componentBatchId).sort(),
    ).toEqual(['CB-1', 'CB-2']);
  });

  /**
   * The stranding case: a leftover smaller than one unit's worth used to count
   * as "has stock", so the run could neither close out (0 buildable) nor swap
   * (nothing reported exhausted).
   */
  it('reports a bag holding less than one unit needs, even though it is not empty', () => {
    const active = sources(['cap', 'CB-1', 402]);
    const capOnly = bom(['cap', 4]);
    const draws = drawsFor(capOnly, active, 100);
    const spent = exhaustedAfter(capOnly, active, draws);
    expect(spent.map((s) => s.componentBatchId)).toEqual(['CB-1']);
    // The 2 left over are NOT written off — they stay on the bag.
    expect(spent[0]!.qtyRemaining).toBe(402);
  });

  it('leaves a bag alone while it can still feed one more unit', () => {
    const active = sources(['cap', 'CB-1', 404]);
    const capOnly = bom(['cap', 4]);
    const draws = drawsFor(capOnly, active, 100);
    expect(exhaustedAfter(capOnly, active, draws)).toEqual([]);
  });
});

describe('spentSources', () => {
  it('finds bags that cannot feed one more unit right now', () => {
    const b = bom(['cap', 6], ['mcu', 1]);
    const active = sources(['cap', 'CB-1', 2], ['mcu', 'CB-2', 40]);
    expect(spentSources(b, active).map((s) => s.componentBatchId)).toEqual(['CB-1']);
  });

  it('is empty when every bag can still build', () => {
    const b = bom(['cap', 6]);
    expect(spentSources(b, sources(['cap', 'CB-1', 6]))).toEqual([]);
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

// ---------------------------------------------------------------------------
// Damaged components
// ---------------------------------------------------------------------------

const damaged = (...entries: [string, number][]) =>
  entries.map(([componentId, qty]) => ({ componentId, qty }));

describe('requirementsWithDamage', () => {
  it('adds the damage recorded against a component to its unit requirement', () => {
    expect(
      requirementsWithDamage(bom(['cap', 4], ['res', 2]), 10, damaged(['cap', 7])),
    ).toEqual([
      { componentId: 'cap', qtyPerUnit: 4, required: 47 },
      { componentId: 'res', qtyPerUnit: 2, required: 20 },
    ]);
  });

  it('leaves untouched components alone', () => {
    expect(requirementsWithDamage(bom(['cap', 4]), 2, [])).toEqual([
      { componentId: 'cap', qtyPerUnit: 4, required: 8 },
    ]);
  });

  it('counts damage with no units at all', () => {
    expect(requirementsWithDamage(bom(['cap', 4]), 0, damaged(['cap', 3]))).toEqual([
      { componentId: 'cap', qtyPerUnit: 4, required: 3 },
    ]);
  });
});

describe('shortfallsFor with damage', () => {
  it('reports a bag that covers the units but not the units plus damage', () => {
    const shortfalls = shortfallsFor(
      bom(['cap', 4]),
      sources(['cap', 'CB-1', 40]),
      10,
      damaged(['cap', 5]),
    );
    expect(shortfalls).toEqual([
      {
        componentId: 'cap',
        qtyPerUnit: 4,
        required: 45,
        componentBatchId: 'CB-1',
        available: 40,
        missing: 5,
      },
    ]);
  });

  it('is silent when the bag covers both', () => {
    expect(
      shortfallsFor(bom(['cap', 4]), sources(['cap', 'CB-1', 45]), 10, damaged(['cap', 5])),
    ).toEqual([]);
  });

  /**
   * A damage-only close-out must not demand a bag for parts it never touches,
   * which is what would force a pointless swap mid-run.
   */
  it('ignores a component with nothing asked of it, even with no bag selected', () => {
    expect(
      shortfallsFor(
        bom(['cap', 4], ['mcu', 1]),
        sources(['cap', 'CB-1', 10]),
        0,
        damaged(['cap', 2]),
      ),
    ).toEqual([]);
  });

  it('still reports a component that has damage but no bag', () => {
    const shortfalls = shortfallsFor(
      bom(['mcu', 1]),
      sources(),
      0,
      damaged(['mcu', 2]),
    );
    expect(shortfalls).toHaveLength(1);
    expect(shortfalls[0]).toMatchObject({
      componentId: 'mcu',
      required: 2,
      componentBatchId: null,
      available: 0,
      missing: 2,
    });
  });
});

describe('drawsFor with damage', () => {
  it('splits a draw into what was built and what was damaged', () => {
    expect(
      drawsFor(bom(['cap', 4], ['res', 2]), sources(['cap', 'CB-1', 100], ['res', 'CB-2', 100]), 10, damaged(['cap', 7])),
    ).toEqual([
      {
        componentId: 'cap',
        componentBatchId: 'CB-1',
        qty: 47,
        qtyForUnits: 40,
        qtyDamaged: 7,
      },
      {
        componentId: 'res',
        componentBatchId: 'CB-2',
        qty: 20,
        qtyForUnits: 20,
        qtyDamaged: 0,
      },
    ]);
  });

  it('draws damage alone when no units were produced', () => {
    expect(
      drawsFor(
        bom(['cap', 4], ['res', 2]),
        sources(['cap', 'CB-1', 100], ['res', 'CB-2', 100]),
        0,
        damaged(['cap', 3]),
      ),
    ).toEqual([
      {
        componentId: 'cap',
        componentBatchId: 'CB-1',
        qty: 3,
        qtyForUnits: 0,
        qtyDamaged: 3,
      },
    ]);
  });

  it('refuses to under-draw when a bag is short', () => {
    expect(() =>
      drawsFor(bom(['cap', 4]), sources(['cap', 'CB-1', 40]), 10, damaged(['cap', 1])),
    ).toThrow(/short/);
  });

  it('empties a bag by damage alone, so exhaustedAfter calls for a swap', () => {
    const draws = drawsFor(bom(['cap', 4]), sources(['cap', 'CB-1', 44]), 10, damaged(['cap', 4]));
    expect(exhaustedAfter(bom(['cap', 4]), sources(['cap', 'CB-1', 44]), draws)).toHaveLength(1);
  });
});

// ---------------------------------------------------------------------------
// Spilling across a roll-over bridge
// ---------------------------------------------------------------------------

const bridged = (
  componentId: string,
  bridgeId: string,
  bridgeQty: number,
  nextId: string,
  nextQty: number,
): ActiveSource => ({
  componentId,
  componentBatchId: bridgeId,
  qtyRemaining: bridgeQty,
  spillTo: { componentBatchId: nextId, qtyRemaining: nextQty },
});

describe('drawing through a roll-over bridge', () => {
  const capOnly = bom(['cap', 6]);

  it('counts the queued bag towards what the run can still build', () => {
    expect(maxUnitsFor(capOnly, [bridged('cap', 'RO-1', 6, 'CB-2', 600)])).toBe(101);
  });

  it('is not short while the bridge and its queued bag together cover it', () => {
    expect(shortfallsFor(capOnly, [bridged('cap', 'RO-1', 6, 'CB-2', 60)], 11)).toEqual([]);
  });

  it('is short when even both together cannot cover it', () => {
    const short = shortfallsFor(capOnly, [bridged('cap', 'RO-1', 6, 'CB-2', 6)], 3);
    expect(short[0]).toMatchObject({ required: 18, available: 12, missing: 6 });
  });

  /**
   * The whole point of the spill: ONE sub-batch spans the bag change, so a
   * shop that logs finished units in groups does not have to close out a
   * block of a single unit just to get past the bridge.
   */
  it('drains the bridge first, then takes the rest from the queued bag', () => {
    const draws = drawsFor(capOnly, [bridged('cap', 'RO-1', 6, 'CB-2', 600)], 10);
    expect(draws).toEqual([
      { componentId: 'cap', componentBatchId: 'RO-1', qty: 6, qtyForUnits: 6, qtyDamaged: 0 },
      { componentId: 'cap', componentBatchId: 'CB-2', qty: 54, qtyForUnits: 54, qtyDamaged: 0 },
    ]);
  });

  it('stays on the bridge alone when it covers the whole draw', () => {
    const draws = drawsFor(capOnly, [bridged('cap', 'RO-1', 6, 'CB-2', 600)], 1);
    expect(draws).toEqual([
      { componentId: 'cap', componentBatchId: 'RO-1', qty: 6, qtyForUnits: 6, qtyDamaged: 0 },
    ]);
  });

  it('attributes damage to the bridge first, since that is the bag emptying', () => {
    const draws = drawsFor(capOnly, [bridged('cap', 'RO-1', 6, 'CB-2', 600)], 2, damaged(['cap', 4]));
    expect(draws).toEqual([
      { componentId: 'cap', componentBatchId: 'RO-1', qty: 6, qtyForUnits: 2, qtyDamaged: 4 },
      { componentId: 'cap', componentBatchId: 'CB-2', qty: 10, qtyForUnits: 10, qtyDamaged: 0 },
    ]);
  });

  it('empties the bridge, so it is superseded and the queued bag takes over', () => {
    const source = bridged('cap', 'RO-1', 6, 'CB-2', 600);
    const draws = drawsFor(capOnly, [source], 10);
    expect(exhaustedAfter(capOnly, [source], draws).map((s) => s.componentBatchId)).toEqual([
      'RO-1',
    ]);
  });
});
