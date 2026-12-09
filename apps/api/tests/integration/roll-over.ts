/**
 * The roll-over bridge, end to end against a real Postgres:
 * `pnpm --filter @erp/api run verify:rollover`.
 *
 * The case: a bag holds 2 of a part the BOM takes 6 of per unit. Left alone
 * those 2 are stranded forever. Rolled over, they are combined with 4 from the
 * replacement into a bridge holding exactly one unit's worth.
 *
 * The bridge is then consumed by an ORDINARY block, not by a sub-batch of one
 * unit: finished units are logged in groups here, so a one-unit block would
 * claim a board nobody could identify afterwards. The draw spans both bags and
 * records each with its own quantity.
 *
 * Leaves fixtures behind: FinishedMovement refuses DELETE by design.
 */
import { prisma } from '../../src/shared/db/prisma.js';
import { productionService } from '../../src/modules/production/production.service.js';
import { traceService } from '../../src/modules/trace/trace.service.js';
import type { AuthUser } from '../../src/types/express.js';

const tag = `ROL${Date.now().toString().slice(-7)}`;
const fail: string[] = [];
const check = (label: string, actual: unknown, expected: unknown) => {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}: ${JSON.stringify(actual)}${ok ? '' : ` (expected ${JSON.stringify(expected)})`}`);
  if (!ok) fail.push(label);
};

async function main() {
  const admin = await prisma.user.findFirstOrThrow({ where: { role: 'ADMIN' } });
  const user: AuthUser = {
    id: admin.id, email: admin.email, name: admin.name,
    role: admin.role, isActive: true, mustChangePassword: false,
  };

  const category = await prisma.category.create({ data: { name: `${tag} cat` } });
  const murata = await prisma.manufacturer.create({ data: { name: `${tag} Murata` } });
  const samsung = await prisma.manufacturer.create({ data: { name: `${tag} Samsung` } });
  const sup = await prisma.supplier.create({ data: { name: `${tag} sup` } });

  const cap = await prisma.component.create({
    data: { sku: `${tag}-CAP`, name: 'Ceramic capacitor', value: '100nF', categoryId: category.id },
  });
  const mcu = await prisma.component.create({
    data: { sku: `${tag}-MCU`, name: 'MCU', value: 'ESP32', categoryId: category.id },
  });

  const bag = async (componentId: string, code: string, qty: number, manufacturerId: string) =>
    prisma.componentBatch.create({
      data: {
        code, componentId, manufacturerId, supplierId: sup.id,
        qtyReceived: qty, qtyRemaining: qty, arrivalDate: new Date(), createdById: admin.id,
      },
    });

  // 6 caps per unit. 14 covers 2 units and strands 2.
  const capOld = await bag(cap.id, `${tag}-CAPOLD`, 14, murata.id);
  const capNew = await bag(cap.id, `${tag}-CAPNEW`, 600, samsung.id);
  const mcuBag = await bag(mcu.id, `${tag}-MCU1`, 100, samsung.id);

  const product = await prisma.product.create({
    data: {
      sku: `${tag}-BOARD`, name: 'Roll-over test board',
      bomItems: { create: [
        { componentId: cap.id, qtyPerUnit: 6 },
        { componentId: mcu.id, qtyPerUnit: 1 },
      ] },
    },
  });

  const run = await productionService.start(
    {
      productId: product.id, plannedQty: 20, note: undefined,
      sources: [
        { componentId: cap.id, componentBatchId: capOld.id },
        { componentId: mcu.id, componentBatchId: mcuBag.id },
      ],
    },
    user,
  );
  check('old bag covers 2 units', run.maxUnitsNow, 2);

  // Build the 2 units the old bag covers; 2 caps are left stranded.
  const afterTwo = await productionService.closeSubBatch(
    run.id,
    { goodQty: 2, scrapQty: 0, damagedComponents: [], note: undefined, endRun: false },
    user,
  );
  const spent = afterTwo.exhaustedSources.find((s) => s.batchCode === `${tag}-CAPOLD`);
  check('the old bag is reported spent', Boolean(spent), true);
  check('with 2 stranded pieces', spent?.strandedQty ?? spent?.qtyRemaining, 2);

  // Roll the tail over into a bridge.
  const bridged = await productionService.rollOver(
    run.id, { componentId: cap.id, replacementBatchId: capNew.id }, user,
  );

  const active = bridged.activeSources.find((s) => s.componentId === cap.id)!;
  const bridgeBatchId = active.componentBatchId;
  check('the run now draws from a roll-over bag', active.isRollOver, true);
  check('holding exactly one unit worth', active.qtyRemaining, 6);
  check('the bridge code is an RO code', active.batchCode.startsWith('RO-'), true);
  // unitsAvailable counts the bridge alone; maxUnitsNow counts what the run
  // can really build, which now includes the bag queued behind it.
  check('the bridge alone is one unit', active.unitsAvailable, 1);
  // Bridge 6 + replacement 596 = 602 caps, good for 100 units — but the MCU
  // bag has 98 left after the first two, and the tightest bag is the limit.
  check('but the run can build on through the queued bag', bridged.maxUnitsNow, 98);

  const oldBag = await prisma.componentBatch.findUniqueOrThrow({ where: { id: capOld.id } });
  check('the old bag is now truly empty — nothing written off', oldBag.qtyRemaining, 0);
  const newBag = await prisma.componentBatch.findUniqueOrThrow({ where: { id: capNew.id } });
  check('the replacement gave up exactly the top-up', newBag.qtyRemaining, 600 - 4);

  // Close out an ORDINARY block of 10. The draw spans the bridge (6) and the
  // bag queued behind it (54) inside ONE sub-batch — no one-unit block.
  const afterBridge = await productionService.closeSubBatch(
    run.id,
    { goodQty: 10, scrapQty: 0, damagedComponents: [], note: undefined, endRun: false },
    user,
  );
  check('the block is one sub-batch, not a unit then a block', afterBridge.subBatches.length, 2);
  check('nothing is left to swap', afterBridge.exhaustedSources.length, 0);

  // THE AUTO-ADVANCE: the run must now be on the replacement, no manual swap.
  const nowActive = afterBridge.activeSources.find((s) => s.componentId === cap.id)!;
  check('the run moved itself onto the replacement', nowActive.batchCode, `${tag}-CAPNEW`);

  // The block records BOTH bags for the capacitor, with exact quantities.
  const block = afterBridge.subBatches[1]!;
  const capRows = block.consumption
    .filter((c) => c.sku === `${tag}-CAP`)
    .map((c) => `${c.batchCode}:${c.qtyConsumed}`)
    .sort();
  check('the block draws from the bridge AND the next bag', capRows.length, 2);
  check('with exact quantities per bag', capRows,
    [`${tag}-CAPNEW:54`, capRows.find((r) => r.startsWith('RO-'))!].sort());

  const bridgeRow = block.consumption.find((c) => c.batchCode.startsWith('RO-'))!;
  check('the bridge supplied exactly one unit worth', bridgeRow.qtyConsumed, 6);
  check('and still names both original bags', 
    bridgeRow.rollOverParts.map((p) => `${p.batchCode}:${p.qty}`).sort(),
    [`${tag}-CAPNEW:4`, `${tag}-CAPOLD:2`].sort());

  // THE RECALL PATH: tracing the old bag must reach the block built through
  // the bridge, not just the units it fed directly.
  const trace = await traceService.componentBatch(`${tag}-CAPOLD`);
  check('recalling the old bag reaches both the direct and the bridged block',
    trace.subBatches.length, 2);
  check('and names the bridge it travelled through',
    trace.rollOverBridges.map((b) => b.qty), [2]);

  const back = await traceService.subBatch(block.code);
  const tracedBridge = back.consumption.find((c) => c.batchCode.startsWith('RO-'))!;
  check('the block traces back through the bridge to both real manufacturers',
    tracedBridge.rollOverParts.map((p) => p.manufacturer).sort(),
    [`${tag} Murata`, `${tag} Samsung`].sort());

  // A roll-over bag must not be selectable by anything else.
  let refused = 'no error';
  try {
    await productionService.start(
      {
        productId: product.id, plannedQty: 1, note: undefined,
        sources: [
          { componentId: cap.id, componentBatchId: bridgeBatchId },
          { componentId: mcu.id, componentBatchId: mcuBag.id },
        ],
      },
      user,
    );
  } catch (e) {
    refused = (e as { code?: string }).code ?? 'unknown';
  }
  check('a roll-over bag cannot be picked by another run', refused, 'BATCH_IS_ROLL_OVER');

  console.log(fail.length === 0 ? '\nALL CHECKS PASSED' : `\n${fail.length} FAILED`);
  process.exitCode = fail.length === 0 ? 0 : 1;
  console.log(`Fixtures tagged ${tag} remain. Dev databases only.`);
}

main().finally(() => void prisma.$disconnect());
