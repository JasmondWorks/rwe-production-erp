/**
 * Demo data: clean slate + rich component catalog, multi-bag inventory, and
 * hardware products so production runs, mid-run bag swaps, and forward/
 * backward tracing can all be tested manually.
 *
 * Run: pnpm --filter @erp/api run db:seed:demo
 */

import { prisma } from '../src/shared/db/prisma.js';
import { categoriesService } from '../src/modules/categories/categories.service.js';
import { componentBatchesService } from '../src/modules/component-batches/component-batches.service.js';
import { componentsService } from '../src/modules/components/components.service.js';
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

  // Code counters are deliberately NOT reset: CB-/PB- codes get printed and
  // stuck on physical bags, so a re-seed continues the sequence rather than
  // minting a code that already exists on a shelf somewhere.
  console.log('Cleaning all domain data (keeping user accounts and code counters)…');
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

  // ---- 1. Categories -----------------------------------------------------
  console.log('Creating component categories…');
  const capacitors = await categoriesService.create({
    name: 'Capacitors',
    description: 'MLCC ceramic, electrolytic, and tantalum capacitors',
  });
  const resistors = await categoriesService.create({
    name: 'Resistors',
    description: 'Thick and thin film chip resistors',
  });
  const semiconductors = await categoriesService.create({
    name: 'Semiconductors',
    description: 'MCUs, wireless SoCs, voltage regulators, and discretes',
  });
  const connectors = await categoriesService.create({
    name: 'Connectors',
    description: 'USB-C, JST headers, and board-to-wire connectors',
  });
  const inductors = await categoriesService.create({
    name: 'Inductors & Ferrites',
    description: 'Power inductors and EMI ferrite beads',
  });
  const leds = await categoriesService.create({
    name: 'LEDs & Optoelectronics',
    description: 'Status indicator LEDs and optocouplers',
  });
  const discretes = await categoriesService.create({
    name: 'Diodes & Transistors',
    description: 'Schottky and TVS diodes, MOSFETs, and small-signal BJTs',
  });
  const crystals = await categoriesService.create({
    name: 'Crystals & Oscillators',
    description: 'Quartz crystals and real-time-clock tuning forks',
  });
  const memory = await categoriesService.create({
    name: 'Memory',
    description: 'Serial NOR flash and I2C EEPROM',
  });
  const switches = await categoriesService.create({
    name: 'Switches & Buttons',
    description: 'Tactile switches and slide switches',
  });
  const sensors = await categoriesService.create({
    name: 'Sensors',
    description: 'Environmental and inertial measurement sensors',
  });

  // ---- 2. Manufacturers & Suppliers --------------------------------------
  console.log('Creating manufacturers and suppliers…');
  const murata = await manufacturersService.create({ name: 'Murata', website: 'https://www.murata.com' });
  const samsung = await manufacturersService.create({ name: 'Samsung Electro-Mechanics' });
  const yageo = await manufacturersService.create({ name: 'Yageo' });
  const st = await manufacturersService.create({ name: 'STMicroelectronics' });
  const espressif = await manufacturersService.create({ name: 'Espressif Systems', website: 'https://www.espressif.com' });
  const ti = await manufacturersService.create({ name: 'Texas Instruments', website: 'https://www.ti.com' });
  const jst = await manufacturersService.create({ name: 'JST' });
  const kingbright = await manufacturersService.create({ name: 'Kingbright' });
  const nexperia = await manufacturersService.create({ name: 'Nexperia' });
  const aos = await manufacturersService.create({ name: 'Alpha & Omega Semiconductor' });
  const winbond = await manufacturersService.create({ name: 'Winbond' });
  const microchip = await manufacturersService.create({ name: 'Microchip Technology' });
  const bosch = await manufacturersService.create({ name: 'Bosch Sensortec' });
  const tdk = await manufacturersService.create({ name: 'TDK InvenSense' });
  const epson = await manufacturersService.create({ name: 'Epson' });
  const ck = await manufacturersService.create({ name: 'C&K Switches' });

  const lcsc = await suppliersService.create({
    name: 'LCSC Electronics',
    contactName: 'Wei Zhang',
    email: 'sales@lcsc.example',
  });
  const digikey = await suppliersService.create({
    name: 'DigiKey',
    contactName: 'Sarah Miller',
    email: 'orders@digikey.example',
  });
  const mouser = await suppliersService.create({
    name: 'Mouser Electronics',
    contactName: 'David Chen',
    email: 'support@mouser.example',
  });
  const localVendor = await suppliersService.create({
    name: 'Ikeja Components Ltd',
    contactName: 'Adaeze Okonkwo',
    phone: '+234 801 234 5678',
  });

  // ---- 3. Components -----------------------------------------------------
  console.log('Creating components across categories…');
  const cap100n = await componentsService.create({
    sku: 'CAP-100N-0402',
    categoryId: capacitors.id,
    name: 'Ceramic capacitor',
    value: '100nF',
    packageType: '0402',
    mpn: 'GRM155R71C104KA88D',
    unit: 'pcs',
    reorderLevel: 1000,
  });
  const cap10u = await componentsService.create({
    sku: 'CAP-10U-0805',
    categoryId: capacitors.id,
    name: 'Ceramic capacitor',
    value: '10µF',
    packageType: '0805',
    unit: 'pcs',
    reorderLevel: 300,
  });
  const res10k = await componentsService.create({
    sku: 'RES-10K-0603',
    categoryId: resistors.id,
    name: 'Thick film resistor 1%',
    value: '10kΩ',
    packageType: '0603',
    unit: 'pcs',
    reorderLevel: 1000,
  });
  const res330 = await componentsService.create({
    sku: 'RES-330R-0603',
    categoryId: resistors.id,
    name: 'Thick film resistor 1%',
    value: '330Ω',
    packageType: '0603',
    unit: 'pcs',
    reorderLevel: 500,
  });
  const esp32 = await componentsService.create({
    sku: 'MCU-ESP32-S3',
    categoryId: semiconductors.id,
    name: 'Wi-Fi / BLE SoC',
    value: 'ESP32-S3-WROOM-1',
    packageType: 'Module',
    unit: 'pcs',
    reorderLevel: 40,
  });
  const stm32 = await componentsService.create({
    sku: 'MCU-STM32F103',
    categoryId: semiconductors.id,
    name: 'Microcontroller',
    value: 'STM32F103C8T6',
    packageType: 'LQFP48',
    unit: 'pcs',
    reorderLevel: 40,
  });
  const buckReg = await componentsService.create({
    sku: 'REG-TPS54302',
    categoryId: semiconductors.id,
    name: 'Buck converter',
    value: '5V 3A',
    packageType: 'SOT-23-6',
    mpn: 'TPS54302DDCR',
    unit: 'pcs',
    reorderLevel: 50,
  });
  const usbC = await componentsService.create({
    sku: 'CON-USBC-16P',
    categoryId: connectors.id,
    name: 'USB-C receptacle',
    value: '16-pin',
    packageType: 'SMD',
    unit: 'pcs',
    reorderLevel: 50,
  });
  const jstHeader = await componentsService.create({
    sku: 'CON-JST-PH4',
    categoryId: connectors.id,
    name: 'JST-PH 4-pin header',
    value: '2.0mm',
    packageType: 'THT',
    unit: 'pcs',
    reorderLevel: 60,
  });
  const inductor10u = await componentsService.create({
    sku: 'IND-10UH-4020',
    categoryId: inductors.id,
    name: 'Shielded power inductor',
    value: '10µH',
    packageType: 'SMD-4020',
    unit: 'pcs',
    reorderLevel: 50,
  });
  const ledGreen = await componentsService.create({
    sku: 'LED-GRN-0603',
    categoryId: leds.id,
    name: 'Status LED',
    value: 'Green 525nm',
    packageType: '0603',
    unit: 'pcs',
    reorderLevel: 200,
  });

  const diodeSS34 = await componentsService.create({
    sku: 'DIO-SS34-SMA',
    categoryId: discretes.id,
    name: 'Schottky rectifier 3A',
    value: 'SS34 40V',
    packageType: 'SMA',
    unit: 'pcs',
    reorderLevel: 100,
  });
  const mosfetAO3400 = await componentsService.create({
    sku: 'FET-AO3400-N',
    categoryId: discretes.id,
    name: 'N-channel MOSFET',
    value: '30V 5.7A',
    packageType: 'SOT-23',
    mpn: 'AO3400A',
    unit: 'pcs',
    reorderLevel: 150,
  });
  const bjtBC847 = await componentsService.create({
    sku: 'BJT-BC847-NPN',
    categoryId: discretes.id,
    name: 'NPN small-signal transistor',
    value: '45V 100mA',
    packageType: 'SOT-23',
    unit: 'pcs',
    reorderLevel: 200,
  });
  const xtal8M = await componentsService.create({
    sku: 'XTL-8MHZ-HC49',
    categoryId: crystals.id,
    name: 'Quartz crystal',
    value: '8MHz 20ppm',
    packageType: 'HC-49S',
    unit: 'pcs',
    reorderLevel: 60,
  });
  const xtal32k = await componentsService.create({
    sku: 'XTL-32K768',
    categoryId: crystals.id,
    name: 'RTC tuning-fork crystal',
    value: '32.768kHz',
    packageType: 'SMD-3215',
    unit: 'pcs',
    reorderLevel: 60,
  });
  const flashW25Q = await componentsService.create({
    sku: 'MEM-W25Q128-SPI',
    categoryId: memory.id,
    name: 'Serial NOR flash',
    value: '128Mbit',
    packageType: 'SOIC-8',
    mpn: 'W25Q128JVSIQ',
    unit: 'pcs',
    reorderLevel: 40,
  });
  const eeprom24C = await componentsService.create({
    sku: 'MEM-AT24C256-I2C',
    categoryId: memory.id,
    name: 'I2C EEPROM',
    value: '256Kbit',
    packageType: 'SOIC-8',
    unit: 'pcs',
    reorderLevel: 50,
  });
  const tactSwitch = await componentsService.create({
    sku: 'SW-TACT-6X6',
    categoryId: switches.id,
    name: 'Tactile push switch',
    value: '6x6mm 160gf',
    packageType: 'SMD',
    unit: 'pcs',
    reorderLevel: 100,
  });
  const slideSwitch = await componentsService.create({
    sku: 'SW-SLIDE-SPDT',
    categoryId: switches.id,
    name: 'Slide switch SPDT',
    value: '2-position',
    packageType: 'SMD',
    unit: 'pcs',
    reorderLevel: 60,
  });
  const bme280 = await componentsService.create({
    sku: 'SEN-BME280',
    categoryId: sensors.id,
    name: 'Humidity / pressure / temperature sensor',
    value: 'BME280',
    packageType: 'LGA-8',
    unit: 'pcs',
    reorderLevel: 25,
  });
  const mpu6050 = await componentsService.create({
    sku: 'SEN-MPU6050',
    categoryId: sensors.id,
    name: '6-axis IMU',
    value: 'MPU-6050',
    packageType: 'QFN-24',
    unit: 'pcs',
    reorderLevel: 25,
  });

  // ---- 4. Inventory (every bag linked to BOTH supplier & manufacturer) ---
  // Includes small-quantity bags alongside backup bags so mid-production
  // bag exhaustion & sub-batch switching can be tested directly.
  console.log('Logging inventory bags (all linked to supplier + manufacturer)…');
  const intake = [
    // CAP-100N-0402: small bag (80) + two larger bags
    { componentId: cap100n.id, manufacturer: { id: murata.id }, supplier: { id: lcsc.id },
      qty: 80, lotRef: 'MRT-2448A', departureDate: daysAgo(18), arrivalDate: daysAgo(12) },
    { componentId: cap100n.id, manufacturer: { id: samsung.id }, supplier: { id: digikey.id },
      qty: 2500, lotRef: 'SEM-9921', departureDate: daysAgo(14), arrivalDate: daysAgo(7) },
    { componentId: cap100n.id, manufacturer: { id: murata.id }, supplier: { id: localVendor.id },
      qty: 1500, lotRef: 'MRT-2509', arrivalDate: daysAgo(2) },

    // CAP-10U-0805: small bag (30) + backup bag (600)
    { componentId: cap10u.id, manufacturer: { id: murata.id }, supplier: { id: mouser.id },
      qty: 30, lotRef: 'MRT-10U-01', arrivalDate: daysAgo(10) },
    { componentId: cap10u.id, manufacturer: { id: samsung.id }, supplier: { id: lcsc.id },
      qty: 600, lotRef: 'SEM-10U-09', arrivalDate: daysAgo(4) },

    // RES-10K-0603 & RES-330R-0603
    { componentId: res10k.id, manufacturer: { id: yageo.id }, supplier: { id: lcsc.id },
      qty: 120, lotRef: 'YG-7781', arrivalDate: daysAgo(15) },
    { componentId: res10k.id, manufacturer: { id: yageo.id }, supplier: { id: digikey.id },
      qty: 4000, lotRef: 'YG-8802', arrivalDate: daysAgo(5) },
    { componentId: res330.id, manufacturer: { id: yageo.id }, supplier: { id: lcsc.id },
      qty: 1500, lotRef: 'YG-330-11', arrivalDate: daysAgo(6) },

    // ESP32-S3: small bag (10) + backup bag (80) — great for testing sub-batch bag swap!
    { componentId: esp32.id, manufacturer: { id: espressif.id }, supplier: { id: lcsc.id },
      qty: 10, lotRef: 'ESP-2601A', arrivalDate: daysAgo(9) },
    { componentId: esp32.id, manufacturer: { id: espressif.id }, supplier: { id: mouser.id },
      qty: 80, lotRef: 'ESP-2604B', arrivalDate: daysAgo(3) },

    // STM32F103: small bag (15) + backup bag (100)
    { componentId: stm32.id, manufacturer: { id: st.id }, supplier: { id: digikey.id },
      qty: 15, lotRef: 'ST-2540', arrivalDate: daysAgo(11) },
    { componentId: stm32.id, manufacturer: { id: st.id }, supplier: { id: localVendor.id },
      qty: 100, lotRef: 'ST-2602', arrivalDate: daysAgo(2) },

    // Power, connectors, inductors, LEDs
    { componentId: buckReg.id, manufacturer: { id: ti.id }, supplier: { id: mouser.id },
      qty: 120, lotRef: 'TI-54302', arrivalDate: daysAgo(8) },
    { componentId: usbC.id, manufacturer: { id: jst.id }, supplier: { id: lcsc.id },
      qty: 200, lotRef: 'JST-UC16', arrivalDate: daysAgo(8) },
    { componentId: jstHeader.id, manufacturer: { id: jst.id }, supplier: { id: digikey.id },
      qty: 300, lotRef: 'JST-PH4', arrivalDate: daysAgo(6) },
    { componentId: inductor10u.id, manufacturer: { id: murata.id }, supplier: { id: digikey.id },
      qty: 180, lotRef: 'MRT-IND10', arrivalDate: daysAgo(5) },
    { componentId: ledGreen.id, manufacturer: { id: kingbright.id }, supplier: { id: lcsc.id },
      qty: 800, lotRef: 'KB-GRN-03', arrivalDate: daysAgo(5) },

    // Discretes: two bags of the same part from DIFFERENT manufacturers, so a
    // backward trace from a finished unit lands on a specific maker rather than
    // on "a Schottky diode".
    { componentId: diodeSS34.id, manufacturer: { id: nexperia.id }, supplier: { id: mouser.id },
      qty: 400, lotRef: 'NXP-SS34-A', departureDate: daysAgo(20), arrivalDate: daysAgo(13) },
    { componentId: diodeSS34.id, manufacturer: { id: ti.id }, supplier: { id: localVendor.id },
      qty: 250, lotRef: 'TI-SS34-B', arrivalDate: daysAgo(3) },
    { componentId: mosfetAO3400.id, manufacturer: { id: aos.id }, supplier: { id: lcsc.id },
      qty: 500, lotRef: 'AOS-3400-11', arrivalDate: daysAgo(7) },
    { componentId: bjtBC847.id, manufacturer: { id: nexperia.id }, supplier: { id: digikey.id },
      qty: 900, lotRef: 'NXP-847-04', arrivalDate: daysAgo(9) },

    // Crystals: small bag (12) + backup (150) — a second swap scenario that
    // bites at a different unit count from the ESP32 one.
    { componentId: xtal8M.id, manufacturer: { id: epson.id }, supplier: { id: digikey.id },
      qty: 12, lotRef: 'EPS-8M-A', arrivalDate: daysAgo(12) },
    { componentId: xtal8M.id, manufacturer: { id: epson.id }, supplier: { id: mouser.id },
      qty: 150, lotRef: 'EPS-8M-B', arrivalDate: daysAgo(4) },
    { componentId: xtal32k.id, manufacturer: { id: epson.id }, supplier: { id: lcsc.id },
      qty: 200, lotRef: 'EPS-32K-07', arrivalDate: daysAgo(6) },

    // Memory
    { componentId: flashW25Q.id, manufacturer: { id: winbond.id }, supplier: { id: lcsc.id },
      qty: 60, lotRef: 'WB-128J-21', arrivalDate: daysAgo(8) },
    { componentId: eeprom24C.id, manufacturer: { id: microchip.id }, supplier: { id: digikey.id },
      qty: 150, lotRef: 'MCHP-24C-05', arrivalDate: daysAgo(5) },

    // Switches
    { componentId: tactSwitch.id, manufacturer: { id: ck.id }, supplier: { id: mouser.id },
      qty: 350, lotRef: 'CK-TACT-66', arrivalDate: daysAgo(7) },
    { componentId: slideSwitch.id, manufacturer: { id: ck.id }, supplier: { id: localVendor.id },
      qty: 180, lotRef: 'CK-SLD-02', arrivalDate: daysAgo(4) },

    // Sensors: deliberately scarce — BME280 at 18 is below its reorder level of
    // 25, so the dashboard's low-stock figure has something real to show.
    { componentId: bme280.id, manufacturer: { id: bosch.id }, supplier: { id: digikey.id },
      qty: 18, lotRef: 'BSH-280-33', departureDate: daysAgo(16), arrivalDate: daysAgo(10) },
    { componentId: mpu6050.id, manufacturer: { id: tdk.id }, supplier: { id: lcsc.id },
      qty: 90, lotRef: 'TDK-6050-12', arrivalDate: daysAgo(6) },
  ];

  const bags = [];
  for (const entry of intake) {
    bags.push(await componentBatchesService.create(entry, actor));
  }

  // ---- 5. Products & BOMs ------------------------------------------------
  console.log('Creating hardware products and BOMs…');
  const espBoard = await productsService.create({
    sku: 'BOARD-ESP32-IOT',
    name: 'ESP32-S3 IoT Controller',
    description: 'Wi-Fi/BLE controller board with USB-C and 5V buck stage',
  });
  await productsService.replaceBom(espBoard.id, {
    items: [
      { componentId: esp32.id, qtyPerUnit: 1 },
      { componentId: cap100n.id, qtyPerUnit: 6 },
      { componentId: cap10u.id, qtyPerUnit: 2 },
      { componentId: res10k.id, qtyPerUnit: 4 },
      { componentId: res330.id, qtyPerUnit: 2 },
      { componentId: usbC.id, qtyPerUnit: 1 },
      { componentId: ledGreen.id, qtyPerUnit: 2 },
    ],
  });

  const sensorBoard = await productsService.create({
    sku: 'BOARD-SENSOR-V2',
    name: 'Sensor Node v2',
    description: 'STM32 field sensor board with JST-PH expansion header',
  });
  await productsService.replaceBom(sensorBoard.id, {
    items: [
      { componentId: stm32.id, qtyPerUnit: 1 },
      { componentId: cap100n.id, qtyPerUnit: 8 },
      { componentId: cap10u.id, qtyPerUnit: 2 },
      { componentId: res10k.id, qtyPerUnit: 6 },
      { componentId: jstHeader.id, qtyPerUnit: 2 },
      { componentId: xtal8M.id, qtyPerUnit: 1 },
      { componentId: eeprom24C.id, qtyPerUnit: 1 },
      { componentId: tactSwitch.id, qtyPerUnit: 1 },
      { componentId: diodeSS34.id, qtyPerUnit: 2 },
    ],
  });

  const powerBoard = await productsService.create({
    sku: 'BOARD-PWR-5V',
    name: '5V Buck Power Module',
    description: 'Compact 5V 3A synchronous buck regulator module',
  });
  await productsService.replaceBom(powerBoard.id, {
    items: [
      { componentId: buckReg.id, qtyPerUnit: 1 },
      { componentId: inductor10u.id, qtyPerUnit: 1 },
      { componentId: cap10u.id, qtyPerUnit: 3 },
      { componentId: cap100n.id, qtyPerUnit: 2 },
      { componentId: res10k.id, qtyPerUnit: 2 },
      { componentId: ledGreen.id, qtyPerUnit: 1 },
      { componentId: diodeSS34.id, qtyPerUnit: 1 },
      { componentId: mosfetAO3400.id, qtyPerUnit: 2 },
      { componentId: slideSwitch.id, qtyPerUnit: 1 },
    ],
  });

  const devKit = await productsService.create({
    sku: 'BOARD-ESP32-DEVKIT',
    name: 'ESP32-S3 Sensor Dev Kit',
    description:
      'ESP32-S3 board with BME280, IMU, SPI flash and USB-C. Shares most of its ' +
      'BOM with the IoT controller, so one bag traces forward into two products.',
  });
  await productsService.replaceBom(devKit.id, {
    items: [
      { componentId: esp32.id, qtyPerUnit: 1 },
      { componentId: bme280.id, qtyPerUnit: 1 },
      { componentId: mpu6050.id, qtyPerUnit: 1 },
      { componentId: flashW25Q.id, qtyPerUnit: 1 },
      { componentId: cap100n.id, qtyPerUnit: 10 },
      { componentId: cap10u.id, qtyPerUnit: 3 },
      { componentId: res10k.id, qtyPerUnit: 5 },
      { componentId: usbC.id, qtyPerUnit: 1 },
      { componentId: tactSwitch.id, qtyPerUnit: 2 },
      { componentId: ledGreen.id, qtyPerUnit: 1 },
      { componentId: xtal32k.id, qtyPerUnit: 1 },
    ],
  });

  console.log('\n--- Seeded Inventory Bags ---');
  for (const bag of bags) {
    console.log(
      `  ${bag.code}  ${bag.component.sku.padEnd(15)} qty=${String(bag.qtyRemaining).padStart(5)}` +
        `  mfr=${(bag.manufacturer?.name ?? '-').padEnd(26)} sup=${bag.supplier?.name ?? '-'}`,
    );
  }
  const counts = await Promise.all([
    prisma.category.count(),
    prisma.component.count(),
    prisma.manufacturer.count(),
    prisma.supplier.count(),
    prisma.product.count(),
  ]);
  console.log(
    `\nDone: ${counts[0]} categories, ${counts[1]} components, ${counts[2]} manufacturers, ` +
      `${counts[3]} suppliers, ${bags.length} bags (all with supplier + manufacturer), ` +
      `${counts[4]} products.`,
  );
}

main()
  .catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => void prisma.$disconnect());
