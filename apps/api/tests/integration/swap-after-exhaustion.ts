/**
 * The mid-run bag swap, end to end against a real Postgres:
 * `pnpm --filter @erp/api run verify:swap`.
 *
 * This is the path that was unreachable. Closing a sub-batch supersedes a bag
 * that ran out, which removes it from `activeSources` — so a detail view that
 * derived "needs a swap" from that list alone reported nothing to swap, while
 * `maxUnitsNow` sat at 0 because the component had no source. The run could
 * neither produce nor be repaired, and the UI offered no way forward.
 *
 * Leaves its fixtures behind: FinishedMovement refuses DELETE by design.
 * Dev databases only.
 */
import { prisma } from '../../src/shared/db/prisma.js';
import { productionService } from '../../src/modules/production/production.service.js';
import type { AuthUser } from '../../src/types/express.js';

const tag = `SWP${Date.now().toString().slice(-7)}`;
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
  const mfr = await prisma.manufacturer.create({ data: { name: `${tag} mfr` } });
  const sup = await prisma.supplier.create({ data: { name: `${tag} sup` } });

  const cap = await prisma.component.create({
    data: { sku: `${tag}-CAP`, name: 'Ceramic capacitor', value: '100nF', categoryId: category.id },
  });
  const mcu = await prisma.component.create({
    data: { sku: `${tag}-MCU`, name: 'MCU', value: 'ESP32', categoryId: category.id },
  });

  const bag = async (componentId: string, code: string, qty: number) =>
    prisma.componentBatch.create({
      data: {
        code, componentId, manufacturerId: mfr.id, supplierId: sup.id,
        qtyReceived: qty, qtyRemaining: qty, arrivalDate: new Date(), createdById: admin.id,
      },
    });

  // cap: 6 per unit. 62 covers 10 units and leaves 2 — spent, but NOT empty.
  const capSmall = await bag(cap.id, `${tag}-CAPSMALL`, 62);
  const capBackup = await bag(cap.id, `${tag}-CAPBACKUP`, 600);
  // mcu: 1 per unit, exactly 10 — lands on precisely zero.
  const mcuSmall = await bag(mcu.id, `${tag}-MCUSMALL`, 10);
  const mcuBackup = await bag(mcu.id, `${tag}-MCUBACKUP`, 80);

  const product = await prisma.product.create({
    data: {
      sku: `${tag}-BOARD`, name: 'Swap test board',
      bomItems: { create: [
        { componentId: cap.id, qtyPerUnit: 6 },
        { componentId: mcu.id, qtyPerUnit: 1 },
      ] },
    },
  });

  const run = await productionService.start(
    {
      productId: product.id, plannedQty: 50, note: undefined,
      sources: [
        { componentId: cap.id, componentBatchId: capSmall.id },
        { componentId: mcu.id, componentBatchId: mcuSmall.id },
      ],
    },
    user,
  );
  check('run can build 10 units from the small bags', run.maxUnitsNow, 10);
  check('nothing needs swapping yet', run.exhaustedSources.length, 0);

  // Close out exactly what the small bags cover.
  const after = await productionService.closeSubBatch(
    run.id,
    { goodQty: 10, scrapQty: 0, damagedComponents: [], note: undefined, endRun: false },
    user,
  );

  check('sub-batch A minted', after.subBatches.at(-1)?.code.endsWith('-A'), true);
  check('no more units buildable', after.maxUnitsNow, 0);

  // THE REGRESSION: both spent bags must be offered for swap.
  const flagged = after.exhaustedSources.map((s) => s.batchCode).sort();
  check(
    'both spent bags are reported as needing a swap',
    flagged,
    [`${tag}-CAPSMALL`, `${tag}-MCUSMALL`].sort(),
  );
  const capFlagged = after.exhaustedSources.find((s) => s.batchCode === `${tag}-CAPSMALL`);
  check('the not-quite-empty bag is flagged, with its leftovers intact', capFlagged?.qtyRemaining, 2);

  // Swap both and carry on.
  const swapped = await productionService.swapSources(
    run.id,
    {
      sources: [
        { componentId: cap.id, componentBatchId: capBackup.id },
        { componentId: mcu.id, componentBatchId: mcuBackup.id },
      ],
    },
    user,
  );
  check('nothing left to swap', swapped.exhaustedSources.length, 0);
  check('the run can build again', swapped.maxUnitsNow, 80);

  const second = await productionService.closeSubBatch(
    run.id,
    { goodQty: 5, scrapQty: 0, damagedComponents: [], note: undefined, endRun: false },
    user,
  );
  check('sub-batch B minted from the new bags', second.subBatches.at(-1)?.code.endsWith('-B'), true);
  check('two sub-batches in this run', second.subBatches.length, 2);

  // Each sub-batch must remember ITS OWN bag — the whole point of the snapshot.
  const a = second.subBatches[0]!;
  const b = second.subBatches[1]!;
  check('sub-batch A records the original cap bag',
    a.consumption.find((c) => c.sku === `${tag}-CAP`)?.batchCode, `${tag}-CAPSMALL`);
  check('sub-batch B records the replacement cap bag',
    b.consumption.find((c) => c.sku === `${tag}-CAP`)?.batchCode, `${tag}-CAPBACKUP`);

  const leftover = await prisma.componentBatch.findUniqueOrThrow({ where: { id: capSmall.id } });
  check('the 2 leftovers stay on the shelf, not written off', leftover.qtyRemaining, 2);

  console.log(fail.length === 0 ? '\nALL CHECKS PASSED' : `\n${fail.length} FAILED`);
  process.exitCode = fail.length === 0 ? 0 : 1;
  console.log(`Fixtures tagged ${tag} remain (append-only ledger). Dev databases only.`);
}

main().finally(() => void prisma.$disconnect());
