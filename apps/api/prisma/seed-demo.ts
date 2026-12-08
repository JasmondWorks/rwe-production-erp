/**
 * Demo data: a complete, traceable scenario.
 *
 * Builds the whole chain so the traceability story can be walked end to end
 * without clicking through every screen:
 *
 *   Manufacturer/Supplier -> ComponentBatch (bags)
 *     -> ProductionBatch -> SubBatch
 *
 * Calls the SERVICE layer, not the HTTP API, so it exercises the real business
 * rules (validation, code issuing, guarded draw-down, transactions) without
 * needing a session. Routes and permissions are covered by the integration
 * tests instead.
 *
 * Run: pnpm db:seed:demo   (destructive — clears domain tables first)
 */

import { prisma } from '../src/shared/db/prisma.js';
import { categoriesService } from '../src/modules/categories/categories.service.js';
import { componentsService } from '../src/modules/components/components.service.js';
import { componentBatchesService } from '../src/modules/component-batches/component-batches.service.js';
import { manufacturersService } from '../src/modules/manufacturers/manufacturers.service.js';
import { productsService } from '../src/modules/products/products.service.js';
import { suppliersService } from '../src/modules/suppliers/suppliers.service.js';
import type { AuthUser } from '../src/types/express.js';

function daysAgo(days: number): Date {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() - days);
  date.setUTCHours(9, 0, 0, 0);
  return date;
}

async function main(): Promise<void> {
  const admin = await prisma.user.findFirst({
    where: { role: 'ADMIN' },
    select: { id: true, email: true, name: true, role: true, isActive: true, mustChangePassword: true },
  });

  if (!admin) {
    throw new Error('No admin user. Run `pnpm db:seed` first.');
  }
  const actor: AuthUser = admin;

  console.log('Clearing domain data (users and counters are kept)…');
  await prisma.$executeRawUnsafe(`
    TRUNCATE
      "FinishedMovement",
      "ProductionSubBatchSource", "ProductionSubBatch",
      "ProductionBatchSource", "ProductionBomItem", "ProductionBatch",
      "ComponentMovement", "ComponentBatch",
      "BomItem", "Component", "Category",
      "Manufacturer", "Supplier", "Product"
    CASCADE
  `);

  // ---- master data -------------------------------------------------------
  console.log('Creating categories…');
  const capacitors = await categoriesService.create({
    name: 'Capacitors',
    description: 'Ceramic, electrolytic and tantalum capacitors',
  });
  const resistors = await categoriesService.create({
    name: 'Resistors',
    description: 'Thick and thin film resistors',
  });
  const semiconductors = await categoriesService.create({
    name: 'Semiconductors',
    description: 'Microcontrollers, regulators and discretes',
  });

  console.log('Creating manufacturers…');
  const murata = await manufacturersService.create({
    name: 'Murata',
    website: 'https://www.murata.com',
  });
  const samsung = await manufacturersService.create({
    name: 'Samsung Electro-Mechanics',
  });
  const yageo = await manufacturersService.create({ name: 'Yageo' });
  const st = await manufacturersService.create({ name: 'STMicroelectronics' });

  console.log('Creating suppliers and a distributor…');
  const lcsc = await suppliersService.create({
    name: 'LCSC Electronics',
    contactName: 'Wei Zhang',
    email: 'sales@lcsc.example',
  });
  const localVendor = await suppliersService.create({
    name: 'Ikeja Components Ltd',
    contactName: 'Adaeze Okonkwo',
    phone: '+234 801 234 5678',
  });
  console.log('Creating components…');
  const cap100n = await componentsService.create({
    sku: 'CAP-100N-0402',
    categoryId: capacitors.id,
    name: 'Ceramic capacitor',
    value: '100nF',
    packageType: '0402',
    mpn: 'GRM155R71C104KA88D',
    unit: 'pcs',
    reorderLevel: 2000,
  });
  const cap10u = await componentsService.create({
    sku: 'CAP-10U-0805',
    categoryId: capacitors.id,
    name: 'Ceramic capacitor',
    value: '10µF',
    packageType: '0805',
    unit: 'pcs',
    reorderLevel: 500,
  });
  const res10k = await componentsService.create({
    sku: 'RES-10K-0603',
    categoryId: resistors.id,
    name: 'Thick film resistor 1%',
    value: '10k',
    packageType: '0603',
    unit: 'pcs',
    reorderLevel: 3000,
  });
  const mcu = await componentsService.create({
    sku: 'MCU-STM32F103',
    categoryId: semiconductors.id,
    name: 'Microcontroller',
    value: 'STM32F103C8T6',
    packageType: 'LQFP48',
    unit: 'pcs',
    reorderLevel: 100,
  });

  console.log('Creating a product and its BOM…');
  const board = await productsService.create({
    sku: 'BOARD-SENSOR-V2',
    name: 'Sensor board v2',
    description: 'Custom PCB, revision 2',
  });
  await productsService.replaceBom(board.id, {
    items: [
      { componentId: cap100n.id, qtyPerUnit: 8 },
      { componentId: cap10u.id, qtyPerUnit: 2 },
      { componentId: res10k.id, qtyPerUnit: 12 },
      { componentId: mcu.id, qtyPerUnit: 1 },
    ],
  });

  // ---- inbound: bags logged straight into inventory ----------------------
  console.log('Logging bags into inventory…');

  // Deliberately several bags of the SAME component from DIFFERENT
  // manufacturers — the case that makes bag-level identity necessary.
  const intake = [
    { componentId: cap100n.id, manufacturer: { id: murata.id }, supplier: { id: lcsc.id },
      qty: 5000, lotRef: 'DC2448', departureDate: daysAgo(21), arrivalDate: daysAgo(14) },
    { componentId: cap100n.id, manufacturer: { id: samsung.id }, supplier: { id: lcsc.id },
      qty: 3000, lotRef: 'SEM-9921', departureDate: daysAgo(21), arrivalDate: daysAgo(14) },
    { componentId: cap10u.id, manufacturer: { id: murata.id }, supplier: { id: lcsc.id },
      qty: 1200, lotRef: 'DC2451', departureDate: daysAgo(21), arrivalDate: daysAgo(14) },
    { componentId: res10k.id, manufacturer: { id: yageo.id }, supplier: { id: lcsc.id },
      qty: 10000, lotRef: 'YG-7781', departureDate: daysAgo(21), arrivalDate: daysAgo(14) },
    { componentId: mcu.id, manufacturer: { id: st.id }, supplier: { id: lcsc.id },
      qty: 250, lotRef: 'ST-2540', departureDate: daysAgo(21), arrivalDate: daysAgo(14) },
    { componentId: cap100n.id, manufacturer: { id: murata.id }, supplier: { id: localVendor.id },
      qty: 2000, lotRef: 'DC2509', arrivalDate: daysAgo(3) },
    // A manufacturer typed rather than picked: created on the spot, which is
    // the whole point of accepting a name here.
    { componentId: mcu.id, manufacturer: { name: 'STMicroelectronics (Shenzhen)' },
      supplier: { id: localVendor.id }, qty: 120, lotRef: 'ST-2602', arrivalDate: daysAgo(3) },
  ];

  const bags = [];
  for (const entry of intake) {
    bags.push(await componentBatchesService.create(entry, actor));
  }

  console.log('\n--- Printed labels ---');
  for (const bag of bags) {
    console.log(
      `  ${bag.code}  ${bag.component.sku.padEnd(16)} ${(bag.component.value ?? '').padEnd(8)}` +
        ` mfr=${bag.manufacturer.name.padEnd(30)} lot=${(bag.lotRef ?? '-').padEnd(10)} qty=${bag.qtyRemaining}`,
    );
  }

  const components = await componentsService.list({
    page: 1,
    limit: 20,
    sort: 'sku',
    dir: 'asc',
  });

  console.log('\n--- Stock on hand (derived from bags) ---');
  for (const component of components.components) {
    console.log(
      `  ${component.sku.padEnd(16)} onHand=${String(component.onHand).padStart(6)}` +
        `  bags=${component.openBatchCount}  reorder=${component.reorderLevel}` +
        `  ${component.isLow ? 'LOW' : ''}`,
    );
  }

  const productDetail = await productsService.getDetail(board.id);
  console.log(
    `\n--- ${productDetail.sku}: buildable from total stock = ${productDetail.buildableUnits} units (advisory) ---`,
  );
  for (const line of productDetail.bom) {
    console.log(
      `  ${line.sku.padEnd(16)} ${line.qtyPerUnit}/unit  onHand=${String(line.onHand).padStart(6)}` +
        `  -> ${line.unitsAvailable} units`,
    );
  }

  console.log(
    `\nSeeded: ${bags.length} bags, 1 product with a 4-line BOM.`,
  );
}

main()
  .catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => void prisma.$disconnect());
