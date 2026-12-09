/**
 * The roll-over bridge, end to end against a real Postgres:
 * `pnpm --filter @erp/api run verify:rollover`.
 *
 * The case: a bag holds 2 of a part the BOM takes 6 of per unit. Left alone
 * those 2 are stranded forever. Rolled over, they are combined with 4 from the
 * replacement into a bag holding exactly one unit's worth, which feeds exactly
 * one unit — so a recall on the old bag implicates ONE identifiable unit
 * rather than a whole sub-batch, and no stock is written off.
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
  check('the run now draws from a roll-over bag', active.isRollOver, true);
  check('holding exactly one unit worth', active.qtyRemaining, 6);
  check('the bridge code is an RO code', active.batchCode.startsWith('RO-'), true);
  check('it can build exactly one unit', active.unitsAvailable, 1);

  const oldBag = await prisma.componentBatch.findUniqueOrThrow({ where: { id: capOld.id } });
  check('the old bag is now truly empty — nothing written off', oldBag.qtyRemaining, 0);
  const newBag = await prisma.componentBatch.findUniqueOrThrow({ where: { id: capNew.id } });
  check('the replacement gave up exactly the top-up', newBag.qtyRemaining, 600 - 4);

  // Close out the single bridged unit.
  const afterBridge = await productionService.closeSubBatch(
    run.id,
    { goodQty: 1, scrapQty: 0, damagedComponents: [], note: undefined, endRun: false },
    user,
  );
  check('the bridged unit is its own sub-batch', afterBridge.subBatches.length, 2);
  check('nothing is left to swap', afterBridge.exhaustedSources.length, 0);

  // THE AUTO-ADVANCE: the run must now be on the replacement, with no manual swap.
  const nowActive = afterBridge.activeSources.find((s) => s.componentId === cap.id)!;
  check('the run moved itself onto the replacement', nowActive.batchCode, `${tag}-CAPNEW`);
  // Bounded by the MCU bag, not the caps: 100 - 2 - 1 = 97 units left, against
  // 596/6 = 99 for the replacement caps. The binding constraint is the point.
  check('and can build again, bounded by the tightest bag', afterBridge.maxUnitsNow, 97);

  // Provenance of the bridged unit must name BOTH original bags.
  const bridgedSub = afterBridge.subBatches[1]!;
  const capLine = bridgedSub.consumption.find((c) => c.sku === `${tag}-CAP`)!;
  const parts = capLine.rollOverParts.map((p) => `${p.batchCode}:${p.qty}`).sort();
  check('the bridged unit records both parents with quantities', parts,
    [`${tag}-CAPNEW:4`, `${tag}-CAPOLD:2`].sort());

  // THE RECALL PATH: tracing the old bag must reach the bridged unit.
  const trace = await traceService.componentBatch(`${tag}-CAPOLD`);
  const reached = trace.subBatches.map((s) => s.subBatchCode).sort();
  check('recalling the old bag reaches BOTH the direct and the bridged unit',
    reached.length, 2);
  check('and names the bridge it travelled through',
    trace.rollOverBridges.map((b) => b.qty), [2]);

  // Backward from the bridged unit resolves through the bridge to real makers.
  const back = await traceService.subBatch(bridgedSub.code);
  const capRow = back.consumption.find((c) => c.component.sku === `${tag}-CAP`)!;
  const makers = capRow.rollOverParts.map((p) => p.manufacturer).sort();
  check('the bridged unit traces back to both real manufacturers', makers,
    [`${tag} Murata`, `${tag} Samsung`].sort());

  // A roll-over bag must not be selectable by anything else.
  let refused = 'no error';
  try {
    await productionService.start(
      {
        productId: product.id, plannedQty: 1, note: undefined,
        sources: [
          { componentId: cap.id, componentBatchId: active.componentBatchId },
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
