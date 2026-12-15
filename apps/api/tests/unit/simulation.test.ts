import { describe, expect, it } from 'vitest';

import {
  bagsToCover,
  demandFor,
  qtyIfAlone,
  simulate,
  wholePlanRepeats,
  type ComponentStock,
  type ProductBom,
} from '../../src/shared/production/simulation.js';

const bom = (productId: string, ...lines: [string, number][]): ProductBom => ({
  productId,
  lines: lines.map(([componentId, qtyPerUnit]) => ({ componentId, qtyPerUnit })),
});

const stock = (...entries: [string, number, number[]?][]): ComponentStock[] =>
  entries.map(([componentId, onHand, bagSizes]) => ({
    componentId,
    onHand,
    bagSizes: bagSizes ?? [onHand],
  }));

describe('bagsToCover', () => {
  it('is zero when nothing is required', () => {
    expect(bagsToCover([100, 50], 0)).toBe(0);
  });

  it('takes the fullest bag first', () => {
    expect(bagsToCover([10, 500, 60], 400)).toBe(1);
  });

  it('spans several bags when one cannot cover it', () => {
    expect(bagsToCover([100, 100, 100], 250)).toBe(3);
  });

  it('counts every bag when stock falls short', () => {
    expect(bagsToCover([10, 10], 999)).toBe(2);
  });
});

describe('demandFor', () => {
  /**
   * The whole reason this exists: a component used by two products in the plan
   * must be ONE row with the demands added, not two independent figures.
   */
  it('adds the demands of every product sharing a component', () => {
    const demand = demandFor(
      [
        { productId: 'board-a', qty: 10 },
        { productId: 'board-b', qty: 5 },
      ],
      [bom('board-a', ['cap', 6], ['mcu', 1]), bom('board-b', ['cap', 8])],
      stock(['cap', 1000], ['mcu', 50]),
    );

    const cap = demand.find((entry) => entry.componentId === 'cap')!;
    expect(cap.required).toBe(10 * 6 + 5 * 8);
    expect(cap.shortfall).toBe(0);
    expect(cap.leftover).toBe(1000 - 100);
  });

  it('reports a shortfall when the shelf cannot cover the total', () => {
    const demand = demandFor(
      [{ productId: 'board-a', qty: 100 }],
      [bom('board-a', ['cap', 6])],
      stock(['cap', 500]),
    );
    expect(demand[0]).toMatchObject({ required: 600, onHand: 500, shortfall: 100, leftover: 0 });
  });

  it('treats a component with no stock at all as wholly short', () => {
    const demand = demandFor(
      [{ productId: 'board-a', qty: 1 }],
      [bom('board-a', ['mystery', 3])],
      [],
    );
    expect(demand[0]).toMatchObject({ onHand: 0, shortfall: 3, bagsNeeded: 0 });
  });

  it('flags a leftover too small to build one more unit', () => {
    // 6 per unit, 100 on hand, 16 units planned = 96 used, 4 left.
    const demand = demandFor(
      [{ productId: 'board-a', qty: 16 }],
      [bom('board-a', ['cap', 6])],
      stock(['cap', 100]),
    );
    expect(demand[0]).toMatchObject({ leftover: 4, strandedLeftover: 4 });
  });

  it('does not flag a leftover that can still build another unit', () => {
    const demand = demandFor(
      [{ productId: 'board-a', qty: 15 }],
      [bom('board-a', ['cap', 6])],
      stock(['cap', 100]),
    );
    expect(demand[0]).toMatchObject({ leftover: 10, strandedLeftover: 0 });
  });

  it('measures the leftover against the LARGEST per-unit draw in the plan', () => {
    // 'cap' is taken 6 at a time by one product and 8 by another: a leftover
    // of 7 builds another A but not another B, so it is not yet dust.
    const demand = demandFor(
      [
        { productId: 'board-a', qty: 1 },
        { productId: 'board-b', qty: 1 },
      ],
      [bom('board-a', ['cap', 6]), bom('board-b', ['cap', 8])],
      stock(['cap', 21]),
    );
    expect(demand[0]).toMatchObject({ required: 14, leftover: 7, maxQtyPerUnit: 8, strandedLeftover: 7 });
  });

  it('counts the bags a draw has to span', () => {
    const demand = demandFor(
      [{ productId: 'board-a', qty: 10 }],
      [bom('board-a', ['cap', 6])],
      stock(['cap', 100, [50, 30, 20]]),
    );
    expect(demand[0]!.bagsNeeded).toBe(2);
  });
});

describe('qtyIfAlone', () => {
  it('is bounded by the tightest component', () => {
    expect(
      qtyIfAlone(bom('x', ['cap', 6], ['mcu', 1]).lines, stock(['cap', 600], ['mcu', 40])),
    ).toBe(40);
  });

  it('is zero for a product with no BOM', () => {
    expect(qtyIfAlone([], stock(['cap', 600]))).toBe(0);
  });

  it('is zero when a component is absent entirely', () => {
    expect(qtyIfAlone(bom('x', ['cap', 6], ['missing', 1]).lines, stock(['cap', 600]))).toBe(0);
  });
});

describe('wholePlanRepeats', () => {
  it('is bounded by the component that runs out first', () => {
    const demand = demandFor(
      [{ productId: 'a', qty: 10 }],
      [bom('a', ['cap', 6], ['mcu', 1])],
      stock(['cap', 600], ['mcu', 25]),
    );
    // caps allow 10 repeats of 60; mcus allow 2 repeats of 10.
    expect(wholePlanRepeats(demand)).toBe(2);
  });

  it('is zero when the plan cannot be built even once', () => {
    const demand = demandFor(
      [{ productId: 'a', qty: 10 }],
      [bom('a', ['cap', 6])],
      stock(['cap', 10]),
    );
    expect(wholePlanRepeats(demand)).toBe(0);
  });

  it('is zero for an empty plan', () => {
    expect(wholePlanRepeats([])).toBe(0);
  });
});

describe('simulate', () => {
  const boms = [bom('board-a', ['cap', 6], ['mcu', 1]), bom('board-b', ['cap', 8], ['led', 2])];

  it('passes a plan the shelf can cover', () => {
    const result = simulate(
      [
        { productId: 'board-a', qty: 10 },
        { productId: 'board-b', qty: 10 },
      ],
      boms,
      stock(['cap', 1000], ['mcu', 50], ['led', 100]),
    );
    expect(result.feasible).toBe(true);
    expect(result.shortfalls).toEqual([]);
  });

  it('fails the plan and names the worst shortfall first', () => {
    const result = simulate(
      [
        { productId: 'board-a', qty: 100 },
        { productId: 'board-b', qty: 100 },
      ],
      boms,
      stock(['cap', 100], ['mcu', 90], ['led', 10]),
    );
    expect(result.feasible).toBe(false);
    expect(result.shortfalls[0]!.componentId).toBe('cap');
    expect(result.shortfalls.map((entry) => entry.componentId)).toEqual(['cap', 'led', 'mcu']);
  });

  /**
   * The per-product figure must never be read as what the plan delivers: it
   * ignores the competition that makes the plan infeasible.
   */
  it('reports a standalone figure that exceeds what the plan can deliver', () => {
    const result = simulate(
      [
        { productId: 'board-a', qty: 100 },
        { productId: 'board-b', qty: 100 },
      ],
      boms,
      stock(['cap', 800], ['mcu', 500], ['led', 500]),
    );
    const a = result.products.find((entry) => entry.productId === 'board-a')!;
    expect(a.qtyIfAlone).toBe(133);
    expect(result.feasible).toBe(false);
  });
});
