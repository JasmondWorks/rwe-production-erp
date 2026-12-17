/**
 * Seeds the twelve system CATEGORIES and the option sets a component is
 * composed from. It creates no components.
 *
 * It used to write ~1,500 finished parts. That could never be complete — the
 * cross-product of value, package and every rating across these categories is
 * roughly 20.8 million combinations — so whichever variants were enumerated,
 * the one somebody needed was the one missing. The axes are now stored
 * instead, and a component row appears only when someone composes one.
 *
 * Because of that the component rows the old seed wrote are obsolete, and this
 * removes them. Postgres protects the ones that matter: every relation to
 * Component defaults to RESTRICT, so a part named by a batch, BOM line,
 * movement or production run cannot be deleted. Those are identified first and
 * reported by SKU rather than being left to fail as a foreign-key error.
 *
 * Run: pnpm db:seed:components
 */

import { Prisma } from '@prisma/client';

import { prisma } from '../src/shared/db/prisma.js';

import { CATALOGUE, type CatalogueCategory } from './catalogue.js';

interface Tally {
  added: number;
  updated: number;
  removed: number;
  kept: string[];
  skipped: string[];
}

/**
 * Every option list must be non-empty and free of duplicates before anything
 * is written. A blank option renders as an unpickable row in the add form, and
 * a duplicate shows the same choice twice.
 */
function validate(): string[] {
  const problems: string[] = [];

  for (const category of CATALOGUE) {
    const check = (what: string, values: string[]) => {
      if (values.length === 0) problems.push(`${category.name}: ${what} is empty`);
      if (values.some((value) => value.trim() === '')) {
        problems.push(`${category.name}: ${what} contains a blank`);
      }
      const duplicates = values.filter((value, i) => values.indexOf(value) !== i);
      if (duplicates.length > 0) {
        problems.push(`${category.name}: ${what} repeats ${[...new Set(duplicates)].join(', ')}`);
      }
    };

    check('nameOptions', category.nameOptions);
    check('valueOptions', category.valueOptions);
    check('packageOptions', category.packageOptions);

    const keys = category.fields.map((field) => field.key);
    if (new Set(keys).size !== keys.length) problems.push(`${category.name}: duplicate field keys`);

    for (const field of category.fields) {
      check(`field "${field.key}"`, field.options ?? []);
    }
  }

  return problems;
}

async function seedCategory(category: CatalogueCategory, tally: Tally): Promise<void> {
  const data = {
    description: category.description,
    fields: category.fields as unknown as Prisma.InputJsonValue,
    nameOptions: category.nameOptions as unknown as Prisma.InputJsonValue,
    valueOptions: category.valueOptions as unknown as Prisma.InputJsonValue,
    packageOptions: category.packageOptions as unknown as Prisma.InputJsonValue,
  };

  const existing = await prisma.category.findUnique({ where: { name: category.name } });

  if (!existing) {
    await prisma.category.create({ data: { name: category.name, ...data, isSystem: true } });
    tally.added += 1;
    return;
  }

  if (!existing.isSystem) {
    // Its field keys are the user's. Overwriting them would orphan the
    // attributes every component under it already stores.
    tally.skipped.push(`Category "${category.name}" exists and is not a system category — left alone`);
    return;
  }

  await prisma.category.update({ where: { id: existing.id }, data });
  tally.updated += 1;
}

/**
 * Removes the component rows the old enumerated catalogue wrote.
 *
 * Only rows nothing refers to, and only ones the user has not placed on a
 * shelf: a part named by history, or deliberately binned, is theirs to keep
 * whatever the catalogue now says.
 */
async function removeSeededComponents(tally: Tally): Promise<void> {
  const system = await prisma.component.findMany({
    where: { isSystem: true },
    select: { id: true, sku: true, binId: true },
  });
  if (system.length === 0) return;

  const referenced = new Set<string>();
  for (const row of system) if (row.binId !== null) referenced.add(row.id);

  const ids = system.map((row) => row.id);
  for (let i = 0; i < ids.length; i += 500) {
    const where = { componentId: { in: ids.slice(i, i + 500) } };
    const [batches, boms, movements, runBoms, runSources] = await Promise.all([
      prisma.componentBatch.findMany({ where, select: { componentId: true } }),
      prisma.bomItem.findMany({ where, select: { componentId: true } }),
      prisma.componentMovement.findMany({ where, select: { componentId: true } }),
      prisma.productionBomItem.findMany({ where, select: { componentId: true } }),
      prisma.productionBatchSource.findMany({ where, select: { componentId: true } }),
    ]);
    for (const rows of [batches, boms, movements, runBoms, runSources]) {
      for (const row of rows) referenced.add(row.componentId);
    }
  }

  const removable = system.filter((row) => !referenced.has(row.id));
  for (const row of system) {
    if (referenced.has(row.id)) tally.kept.push(row.sku);
  }

  if (removable.length > 0) {
    const { count } = await prisma.component.deleteMany({
      where: { id: { in: removable.map((row) => row.id) } },
    });
    tally.removed = count;
  }
}

async function main(): Promise<void> {
  const problems = validate();
  if (problems.length > 0) {
    throw new Error(`catalogue.ts is invalid:\n  - ${problems.join('\n  - ')}`);
  }

  const axes = CATALOGUE.reduce(
    (sum, category) =>
      sum + category.nameOptions.length + category.valueOptions.length +
      category.packageOptions.length +
      category.fields.reduce((n, field) => n + (field.options?.length ?? 0), 0),
    0,
  );
  console.log(`Seeding ${CATALOGUE.length} system categories (${axes} options across all axes)…`);

  const tally: Tally = { added: 0, updated: 0, removed: 0, kept: [], skipped: [] };

  for (const category of CATALOGUE) {
    await seedCategory(category, tally);
  }
  await removeSeededComponents(tally);

  console.log(`Categories: ${tally.added} added, ${tally.updated} updated.`);
  console.log(`Seeded components removed: ${tally.removed}.`);
  if (tally.kept.length > 0) {
    console.log(
      `Kept ${tally.kept.length} that are referenced or placed: ${tally.kept.slice(0, 20).join(', ')}` +
        (tally.kept.length > 20 ? ', …' : ''),
    );
  }
  for (const skip of tally.skipped) console.log(`  skipped: ${skip}`);
}

main()
  .catch((err: unknown) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => void prisma.$disconnect());
