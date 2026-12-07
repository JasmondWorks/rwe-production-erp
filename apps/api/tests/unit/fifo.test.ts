import { describe, expect, it } from 'vitest';

import {
  allocateFifo,
  availableByComponent,
  findShortages,
  requirementsForUnits,
  type OpenLot,
} from '../../src/shared/stock/fifo.js';

/** Oldest first, as lockOpenLots returns them. */
const lots = (...entries: [string, string, number][]): OpenLot[] =>
  entries.map(([id, componentId, qtyRemaining]) => ({ id, componentId, qtyRemaining }));

describe('availableByComponent', () => {
  it('sums remainders per component', () => {
    const totals = availableByComponent(lots(['l1', 'c1', 100], ['l2', 'c1', 50], ['l3', 'c2', 7]));
    expect(totals.get('c1')).toBe(150);
    expect(totals.get('c2')).toBe(7);
  });

  it('returns an empty map for no lots', () => {
    expect(availableByComponent([]).size).toBe(0);
  });
});

describe('findShortages', () => {
  it('is empty when every requirement is covered', () => {
    expect(
      findShortages([{ componentId: 'c1', required: 120 }], lots(['l1', 'c1', 100], ['l2', 'c1', 50])),
    ).toEqual([]);
  });

  it('reports the exact missing quantity (AC-07)', () => {
    expect(
      findShortages([{ componentId: 'c1', required: 1000 }], lots(['l1', 'c1', 940])),
    ).toEqual([{ componentId: 'c1', required: 1000, available: 940, missing: 60 }]);
  });

  it('reports a component with no lots at all', () => {
    expect(findShortages([{ componentId: 'ghost', required: 5 }], [])).toEqual([
      { componentId: 'ghost', required: 5, available: 0, missing: 5 },
    ]);
  });

  it('lists every short component, not just the first', () => {
    const shortages = findShortages(
      [
        { componentId: 'c1', required: 10 },
        { componentId: 'c2', required: 10 },
        { componentId: 'c3', required: 10 },
      ],
      lots(['l1', 'c1', 1], ['l2', 'c2', 10], ['l3', 'c3', 3]),
    );
    expect(shortages.map((s) => s.componentId)).toEqual(['c1', 'c3']);
  });

  it('treats exactly-enough as covered', () => {
    expect(findShortages([{ componentId: 'c1', required: 100 }], lots(['l1', 'c1', 100]))).toEqual([]);
  });
});

describe('allocateFifo', () => {
  it('drains the older lot before the newer one (AC-06)', () => {
    const plan = allocateFifo(
      [{ componentId: 'c1', required: 120 }],
      lots(['older', 'c1', 100], ['newer', 'c1', 50]),
    );
    expect(plan).toEqual([
      { lotId: 'older', componentId: 'c1', qty: 100 },
      { lotId: 'newer', componentId: 'c1', qty: 20 },
    ]);
  });

  it('takes from a single lot when it suffices', () => {
    expect(allocateFifo([{ componentId: 'c1', required: 30 }], lots(['l1', 'c1', 100]))).toEqual([
      { lotId: 'l1', componentId: 'c1', qty: 30 },
    ]);
  });

  it('consumes a lot exactly and stops', () => {
    expect(
      allocateFifo([{ componentId: 'c1', required: 100 }], lots(['l1', 'c1', 100], ['l2', 'c1', 5])),
    ).toEqual([{ lotId: 'l1', componentId: 'c1', qty: 100 }]);
  });

  it('spans many lots', () => {
    const plan = allocateFifo(
      [{ componentId: 'c1', required: 25 }],
      lots(['a', 'c1', 10], ['b', 'c1', 10], ['c', 'c1', 10]),
    );
    expect(plan).toEqual([
      { lotId: 'a', componentId: 'c1', qty: 10 },
      { lotId: 'b', componentId: 'c1', qty: 10 },
      { lotId: 'c', componentId: 'c1', qty: 5 },
    ]);
    expect(plan.reduce((sum, p) => sum + p.qty, 0)).toBe(25);
  });

  it('allocates several components independently', () => {
    const plan = allocateFifo(
      [
        { componentId: 'c1', required: 5 },
        { componentId: 'c2', required: 15 },
      ],
      lots(['l1', 'c1', 10], ['l2', 'c2', 10], ['l3', 'c2', 10]),
    );
    expect(plan).toEqual([
      { lotId: 'l1', componentId: 'c1', qty: 5 },
      { lotId: 'l2', componentId: 'c2', qty: 10 },
      { lotId: 'l3', componentId: 'c2', qty: 5 },
    ]);
  });

  it('skips a zero requirement', () => {
    expect(allocateFifo([{ componentId: 'c1', required: 0 }], lots(['l1', 'c1', 10]))).toEqual([]);
  });

  it('never silently under-allocates — it throws', () => {
    expect(() =>
      allocateFifo([{ componentId: 'c1', required: 50 }], lots(['l1', 'c1', 10])),
    ).toThrow(/40 short/);
  });

  it('ignores lots belonging to other components', () => {
    expect(() =>
      allocateFifo([{ componentId: 'c1', required: 5 }], lots(['other', 'c2', 999])),
    ).toThrow(/5 short/);
  });
});

describe('requirementsForUnits', () => {
  it('multiplies the BOM snapshot by good plus scrap (AC-08)', () => {
    // 90 good + 10 scrap means components for 100 units.
    expect(
      requirementsForUnits(
        [
          { componentId: 'c1', qtyPerUnit: 4 },
          { componentId: 'c2', qtyPerUnit: 1 },
        ],
        100,
      ),
    ).toEqual([
      { componentId: 'c1', required: 400 },
      { componentId: 'c2', required: 100 },
    ]);
  });

  it('yields zero requirements for zero units', () => {
    expect(requirementsForUnits([{ componentId: 'c1', qtyPerUnit: 4 }], 0)).toEqual([
      { componentId: 'c1', required: 0 },
    ]);
  });

  it('is empty for an empty BOM', () => {
    expect(requirementsForUnits([], 10)).toEqual([]);
  });
});

describe('shortage check and allocation agree', () => {
  it('whenever findShortages is empty, allocateFifo succeeds', () => {
    const available = lots(['a', 'c1', 7], ['b', 'c1', 11], ['c', 'c2', 3]);

    for (let required = 0; required <= 18; required += 1) {
      const requirements = [{ componentId: 'c1', required }];
      const shortages = findShortages(requirements, available);

      if (shortages.length === 0) {
        const plan = allocateFifo(requirements, available);
        expect(plan.reduce((sum, p) => sum + p.qty, 0)).toBe(required);
      } else {
        expect(() => allocateFifo(requirements, available)).toThrow();
      }
    }
  });
});
