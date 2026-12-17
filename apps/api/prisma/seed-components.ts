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
 * Run: pnpm db:seed:components
 */

import { Prisma } from '@prisma/client';

import { prisma } from '../src/shared/db/prisma.js';

import { CATALOGUE, type CatalogueCategory } from './catalogue.js';

interface Tally {
  added: number;
  updated: number;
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

  const tally: Tally = { added: 0, updated: 0, skipped: [] };

  for (const category of CATALOGUE) {
    await seedCategory(category, tally);
  }

  console.log(`Categories: ${tally.added} added, ${tally.updated} updated.`);
  for (const skip of tally.skipped) console.log(`  skipped: ${skip}`);
}

main()
  .catch((err: unknown) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => void prisma.$disconnect());
