/**
 * End-to-end check of damaged-component accounting at close-out, against a real
 * Postgres: `pnpm --filter @erp/api run verify:damage`.
 *
 * NOT part of `pnpm test`, which runs without a database. It lives here because
 * it caught something no unit test could — a CHECK constraint that forbade a
 * sub-batch with no units, which is exactly what a damage-only close-out is.
 * Arithmetic is tested pure in tests/unit/allocation.test.ts; this covers the
 * transaction, the ledger and the constraints.
 *
 * Builds its own fixtures under a unique tag and LEAVES THEM: FinishedMovement
 * is an append-only ledger that refuses DELETE, so a run's output cannot be
 * cleaned up. Dev databases only. Repeat runs are safe — every run uses a fresh
 * tag.
 */
import { prisma } from '../../src/shared/db/prisma.js';
import { productionService } from '../../src/modules/production/production.service.js';
import type { AuthUser } from '../../src/types/express.js';

const tag = `DMG${Date.now().toString().slice(-7)}`;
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
    data: { sku: `${tag}-MCU`, name: 'Microcontroller', value: 'STM32F103', categoryId: category.id },
  });

  const bagFor = async (componentId: string, code: string, qty: number) =>
    prisma.componentBatch.create({
      data: {
        code, componentId, manufacturerId: mfr.id, supplierId: sup.id,
        qtyReceived: qty, qtyRemaining: qty,
        arrivalDate: new Date(), createdById: admin.id,
      },
    });
  const capBag = await bagFor(cap.id, `${tag}-B1`, 1000);
  const mcuBag = await bagFor(mcu.id, `${tag}-B2`, 100);

  const product = await prisma.product.create({
    data: {
      sku: `${tag}-PROD`, name: 'Test board',
      bomItems: { create: [
        { componentId: cap.id, qtyPerUnit: 4 },
        { componentId: mcu.id, qtyPerUnit: 1 },
      ] },
    },
  });

  // --- start a run, then close a sub-batch with damage -------------------
  const run = await productionService.start(
    {
      productId: product.id, plannedQty: 50, note: undefined,
      sources: [
        { componentId: cap.id, componentBatchId: capBag.id },
        { componentId: mcu.id, componentBatchId: mcuBag.id },
      ],
    },
    user,
  );

  const closed = await productionService.closeSubBatch(
    run.id,
    {
      goodQty: 10, scrapQty: 0,
      damagedComponents: [{ componentId: cap.id, qty: 7 }],
      note: undefined, endRun: false,
    },
    user,
  );

  const sub = closed.subBatches.at(-1)!;
  const capLine = sub.consumption.find((c) => c.componentId === cap.id)!;
  const mcuLine = sub.consumption.find((c) => c.componentId === mcu.id)!;

  check('cap consumed into units (10 x 4)', capLine.qtyConsumed, 40);
  check('cap damaged', capLine.qtyDamaged, 7);
  check('cap value surfaced for identification', capLine.value, '100nF');
  check('mcu consumed', mcuLine.qtyConsumed, 10);
  check('mcu damaged', mcuLine.qtyDamaged, 0);

  const capAfter = await prisma.componentBatch.findUniqueOrThrow({ where: { id: capBag.id } });
  check('cap bag drawn down by units AND damage', capAfter.qtyRemaining, 1000 - 47);

  const moves = await prisma.componentMovement.findMany({
    where: { subBatchId: sub.id, componentId: cap.id },
    orderBy: { type: 'asc' },
  });
  check(
    'two ledger movements: production use and damage write-off',
    [...moves.map((m) => [m.type, m.qty, m.reason])].sort(),
    [['ADJUSTMENT', -7, 'DAMAGED'], ['PRODUCTION_USE', -40, null]].sort(),
  );

  // --- a damage-only close-out, no units at all ---------------------------
  const damageOnly = await productionService.closeSubBatch(
    run.id,
    {
      goodQty: 0, scrapQty: 0,
      damagedComponents: [{ componentId: mcu.id, qty: 3 }],
      note: undefined, endRun: false,
    },
    user,
  );
  const sub2 = damageOnly.subBatches.at(-1)!;
  check('damage-only sub-batch records only the damaged component', sub2.consumption.length, 1);
  check('damage-only: nothing consumed', sub2.consumption[0]!.qtyConsumed, 0);
  check('damage-only: 3 damaged', sub2.consumption[0]!.qtyDamaged, 3);
  check('damage-only: no good units', sub2.goodQty, 0);

  const mcuAfter = await prisma.componentBatch.findUniqueOrThrow({ where: { id: mcuBag.id } });
  check('mcu bag down by 10 built + 3 damaged', mcuAfter.qtyRemaining, 100 - 13);

  // --- over-drawing must be refused --------------------------------------
  let refused = 'no error';
  try {
    await productionService.closeSubBatch(
      run.id,
      { goodQty: 0, scrapQty: 0, damagedComponents: [{ componentId: mcu.id, qty: 9999 }], note: undefined, endRun: false },
      user,
    );
  } catch (e) {
    refused = (e as { code?: string }).code ?? 'unknown';
  }
  check('damage beyond what the bag holds is refused', refused, 'INSUFFICIENT_BATCH_STOCK');

  console.log(fail.length === 0 ? '\nALL CHECKS PASSED' : `\n${fail.length} FAILED`);
  process.exitCode = fail.length === 0 ? 0 : 1;

  console.log(
    `Fixtures tagged ${tag} remain in the database. FinishedMovement is an ` +
      'append-only ledger that refuses DELETE by design, and it refers to the ' +
      'sub-batch, so nothing above it can be removed either. Run this against a ' +
      'dev database.',
  );
}

main().finally(() => void prisma.$disconnect());
