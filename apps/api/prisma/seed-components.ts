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
import { buildSku, skuVariant } from '../src/modules/components/sku.js';

import { CATALOGUE, type CatalogueCategory, type CatalogueComponent } from './catalogue.js';

interface Tally {
  categoriesAdded: number;
  categoriesPresent: number;
  componentsAdded: number;
  componentsPresent: number;
  retired: number;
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
    // Without this a 10k 0603 at 1% and at 5% are one SKU and the second
    // silently never gets created.
    variant: skuVariant(category.fields, component.attributes ?? {}),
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

/**
 * Removes system components the catalogue no longer produces.
 *
 * Editing catalogue.ts — correcting a value, adding a rating that changes a
 * SKU — otherwise leaves the old row behind forever, and `isSystem` blocks
 * deactivating it through the UI, so the catalogue would only ever grow
 * wrong.
 *
 * It deletes ONLY rows nothing refers to. A component named by a batch, a BOM,
 * a movement or a production run is history and is kept whatever the catalogue
 * now says; so is one a user has placed in a bin, because that placement is
 * their decision and not ours to discard. Anything kept is reported by name.
 */
async function retireWithdrawn(validSkus: Set<string>, tally: Tally): Promise<void> {
  const system = await prisma.component.findMany({
    where: { isSystem: true },
    select: { id: true, sku: true, binId: true },
  });
  const withdrawn = system.filter((row) => !validSkus.has(row.sku));
  if (withdrawn.length === 0) return;

  const ids = withdrawn.map((row) => row.id);
  const referenced = new Set<string>();
  // Placement is a decision someone made about this part; treat it as a
  // reference so the row survives.
  for (const row of withdrawn) if (row.binId !== null) referenced.add(row.id);

  for (let i = 0; i < ids.length; i += 500) {
    const slice = ids.slice(i, i + 500);
    const where = { componentId: { in: slice } };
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

  const removable = withdrawn.filter((row) => !referenced.has(row.id));
  for (const row of withdrawn) {
    if (referenced.has(row.id)) {
      tally.skipped.push(
        `${row.sku} is no longer in the catalogue but is referenced or placed — kept`,
      );
    }
  }

  if (removable.length > 0) {
    const { count } = await prisma.component.deleteMany({
      where: { id: { in: removable.map((row) => row.id) } },
    });
    tally.retired = count;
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
    retired: 0,
    skipped: [],
  };

  const present = await existingSkus();

  for (const category of CATALOGUE) {
    await seedCategory(category, present, tally);
  }

  // After adding, so a failure partway through never deletes first.
  await retireWithdrawn(
    new Set(
      CATALOGUE.flatMap((category) =>
        category.components.map((component) => skuFor(category, component)),
      ),
    ),
    tally,
  );

  console.log(
    `Categories: ${tally.categoriesAdded} added, ${tally.categoriesPresent} already present.`,
  );
  console.log(
    `Components: ${tally.componentsAdded} added, ${tally.componentsPresent} already present, ` +
      `${tally.retired} retired.`,
  );
  for (const skip of tally.skipped) console.log(`  skipped: ${skip}`);
}

main()
  .catch((err: unknown) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => void prisma.$disconnect());
