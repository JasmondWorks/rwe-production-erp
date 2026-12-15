/**
 * Seeds the SYSTEM catalogue — the categories and generic components in
 * `catalogue.ts`, so a fresh install has something to receive and build with
 * before anyone types a part number.
 *
 * ADDITIVE AND IDEMPOTENT. Unlike `seed-demo.ts` it truncates nothing and
 * touches no shipment, batch or production row. Re-running it after adding an
 * entry to the catalogue inserts only what is missing.
 *
 * It deliberately does NOT adopt rows it did not create. A category or SKU that
 * already exists without `isSystem` was made by a user — renaming it or
 * reaching into its attributes under a system flag would change the meaning of
 * batches and BOM lines already pointing at it. Those are reported and skipped.
 *
 * Run: pnpm db:seed:components
 */

import { Prisma } from '@prisma/client';

import { prisma } from '../src/shared/db/prisma.js';
import { checkAttributes } from '../src/modules/components/attributes.js';
import { buildSku } from '../src/modules/components/sku.js';

import { CATALOGUE, type CatalogueCategory, type CatalogueComponent } from './catalogue.js';

interface Tally {
  categoriesAdded: number;
  categoriesPresent: number;
  componentsAdded: number;
  componentsPresent: number;
  skipped: string[];
}

/**
 * Every attribute key is checked against its category's own fields before
 * anything is written. The seed bypasses componentsService — the only writer
 * that can set `isSystem` — so this is the one thing standing between a typo in
 * `catalogue.ts` and a component whose attributes the edit form cannot show.
 */
function validate(): string[] {
  const problems: string[] = [];
  const skus = new Map<string, string>();

  for (const category of CATALOGUE) {
    for (const component of category.components) {
      const { problems: attributeProblems } = checkAttributes(
        category.fields,
        component.attributes ?? {},
      );
      for (const problem of attributeProblems) {
        problems.push(`${category.name} / ${label(component)}: ${problem.message} (${problem.path})`);
      }

      // A collision would make the second entry update the first on every run.
      const sku = skuFor(category, component);
      const clash = skus.get(sku);
      if (clash) problems.push(`Duplicate SKU ${sku}: ${clash} and ${label(component)}`);
      else skus.set(sku, label(component));
    }
  }

  return problems;
}

const label = (component: CatalogueComponent) =>
  component.value ? `${component.name} ${component.value}` : component.name;

/** The same SKU a user-added component would get, so the two forms match. */
const skuFor = (category: CatalogueCategory, component: CatalogueComponent) =>
  buildSku({
    category: category.name,
    name: component.name,
    value: component.value,
    packageType: component.packageType,
  });

/**
 * Every SKU the catalogue will produce, looked up in ONE query.
 *
 * The per-component findUnique this replaced was ~950 sequential round trips,
 * which against a pooled Neon endpoint is minutes of latency for a seed that
 * mostly finds everything already present.
 */
async function existingSkus(): Promise<Map<string, boolean>> {
  const all = CATALOGUE.flatMap((category) =>
    category.components.map((component) => skuFor(category, component)),
  );

  const found = new Map<string, boolean>();
  // Chunked: a single IN () list of ~1,000 parameters is near the limit of what
  // is sensible to send, and this grows with the catalogue.
  for (let i = 0; i < all.length; i += 500) {
    const rows = await prisma.component.findMany({
      where: { sku: { in: all.slice(i, i + 500) } },
      select: { sku: true, isSystem: true },
    });
    for (const row of rows) found.set(row.sku, row.isSystem);
  }
  return found;
}

async function seedCategory(
  category: CatalogueCategory,
  present: Map<string, boolean>,
  tally: Tally,
): Promise<void> {
  const fields = category.fields as unknown as Prisma.InputJsonValue;
  const existing = await prisma.category.findUnique({ where: { name: category.name } });

  let categoryId: string;
  if (!existing) {
    const created = await prisma.category.create({
      data: {
        name: category.name,
        description: category.description,
        fields,
        isSystem: true,
      },
    });
    categoryId = created.id;
    tally.categoriesAdded += 1;
  } else if (!existing.isSystem) {
    // Its field keys are the user's, not ours; our components' attributes would
    // not match them.
    tally.skipped.push(
      `Category "${category.name}" already exists and is not a system category — ` +
        `left alone, and its ${category.components.length} catalogue component(s) skipped`,
    );
    return;
  } else {
    // Kept in step with the catalogue: a field added here must reach the
    // add-component form, and the keys only ever grow.
    await prisma.category.update({
      where: { id: existing.id },
      data: { description: category.description, fields },
    });
    categoryId = existing.id;
    tally.categoriesPresent += 1;
  }

  const toCreate: Prisma.ComponentCreateManyInput[] = [];
  for (const component of category.components) {
    const sku = skuFor(category, component);
    const isSystem = present.get(sku);

    if (isSystem !== undefined) {
      if (isSystem) tally.componentsPresent += 1;
      else tally.skipped.push(`SKU ${sku} already belongs to a user-created component — left alone`);
      continue;
    }

    toCreate.push({
      sku,
      categoryId,
      name: component.name,
      value: component.value ?? null,
      packageType: component.packageType ?? null,
      mountingType: component.mountingType ?? null,
      attributes: (component.attributes ?? {}) as Prisma.InputJsonValue,
      description: component.description ?? null,
      unit: component.unit ?? 'pcs',
      reorderLevel: component.reorderLevel ?? 0,
      // Placement is left unset on purpose: which bin a part lives in is this
      // site's decision, and the assembly hall does not exist yet on a fresh
      // install. The user assigns it when the first shipment arrives.
      isSystem: true,
    });
  }

  if (toCreate.length > 0) {
    // One statement per category rather than one per component.
    const { count } = await prisma.component.createMany({ data: toCreate });
    tally.componentsAdded += count;
  }
}

async function main(): Promise<void> {
  const problems = validate();
  if (problems.length > 0) {
    throw new Error(`catalogue.ts is invalid:\n  - ${problems.join('\n  - ')}`);
  }

  const total = CATALOGUE.reduce((sum, category) => sum + category.components.length, 0);
  console.log(`Seeding ${CATALOGUE.length} system categories and ${total} system components…`);

  const tally: Tally = {
    categoriesAdded: 0,
    categoriesPresent: 0,
    componentsAdded: 0,
    componentsPresent: 0,
    skipped: [],
  };

  const present = await existingSkus();

  for (const category of CATALOGUE) {
    await seedCategory(category, present, tally);
  }

  console.log(
    `Categories: ${tally.categoriesAdded} added, ${tally.categoriesPresent} already present.`,
  );
  console.log(
    `Components: ${tally.componentsAdded} added, ${tally.componentsPresent} already present.`,
  );
  for (const skip of tally.skipped) console.log(`  skipped: ${skip}`);
}

main()
  .catch((err: unknown) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => void prisma.$disconnect());
