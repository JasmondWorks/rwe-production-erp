import type { Prisma } from '@prisma/client';

import { ConflictError, NotFoundError, ValidationError } from '../../shared/errors/index.js';
import { pageMeta, type PageMeta } from '../../shared/http/respond.js';
import { mentionsPlacement } from '../../shared/utils/placement.js';
import { categoriesService } from '../categories/categories.service.js';
import { storageService } from '../storage/storage.service.js';

import { checkAttributes } from './attributes.js';
import { componentsRepository, type ComponentRow } from './components.repository.js';
import { buildSku, firstFreeSku, skuVariant } from './sku.js';
import type {
  ComponentResponse,
  CreateComponentBody,
  ListComponentsQuery,
  UpdateComponentBody,
} from '@erp/contracts/modules/components/dtos/index';

function toComponentResponse(row: ComponentRow): ComponentResponse {
  return {
    id: row.id,
    sku: row.sku,
    category: { id: row.categoryId, name: row.categoryName },
    name: row.name,
    value: row.value,
    packageType: row.packageType,
    mountingType: row.mountingType,
    attributes: row.attributes as Record<string, string>,
    rack: row.rack,
    location: row.location,
    bin: row.bin,
    mpn: row.mpn,
    description: row.description,
    unit: row.unit,
    reorderLevel: row.reorderLevel,
    isSystem: row.isSystem,
    isActive: row.isActive,
    onHand: row.onHand,
    openBatchCount: row.openBatchCount,
    isLow: row.onHand <= row.reorderLevel,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

/** The values to store, or a 400 naming each field that is wrong. */
function validAttributes(
  fields: Parameters<typeof checkAttributes>[0],
  input: Readonly<Record<string, string>>,
): Record<string, string> {
  const { values, problems } = checkAttributes(fields, input);
  if (problems[0]) throw new ValidationError(problems, problems[0].message);
  return values;
}

/**
 * What a system component IS cannot be edited — the seeded catalogue is shared
 * vocabulary, and a renamed or re-categorised entry silently changes the
 * meaning of every batch and BOM line already pointing at it. Everything
 * omitted here is this SITE's fact about the part rather than the part itself:
 * where it sits, which MPN is actually bought, the reorder level, the note.
 */
const LOCKED_ON_SYSTEM = [
  'categoryId',
  'name',
  'value',
  'packageType',
  'mountingType',
  'attributes',
  'unit',
] as const;

function assertSystemEditable(
  existing: { sku: string; isSystem: boolean },
  patch: UpdateComponentBody,
): void {
  if (!existing.isSystem) return;

  const locked = LOCKED_ON_SYSTEM.filter((field) => patch[field] !== undefined);
  if (locked.length > 0) {
    throw new ConflictError(
      'SYSTEM_RECORD',
      `${existing.sku} is a system component: ${locked.join(', ')} cannot be changed. ` +
        'Add your own component instead.',
      locked.map((field) => ({ in: 'body', path: field, message: 'Read-only on a system component' })),
    );
  }
  if (patch.isActive === false) {
    throw new ConflictError(
      'SYSTEM_RECORD',
      `${existing.sku} is a system component and cannot be deactivated`,
    );
  }
}

/**
 * Value and package must come from the category's own option sets.
 *
 * This is the reason the sets live in the database rather than the frontend:
 * a dropdown stops someone typing "50 V" in the UI, but nothing stops a
 * request doing it directly, and one free-text value is all it takes for the
 * same rating to exist three ways. An empty set means the category is
 * unconstrained, which is where a user-made one starts.
 */
function assertComposable(
  category: { valueOptions: string[]; packageOptions: string[] },
  input: { value?: string | null; packageType?: string | null },
): void {
  const problems: { in: string; path: string; message: string }[] = [];

  if (
    category.valueOptions.length > 0 &&
    input.value != null &&
    !category.valueOptions.includes(input.value)
  ) {
    problems.push({ in: 'body', path: 'value', message: 'Not a value this category offers' });
  }
  if (
    category.packageOptions.length > 0 &&
    input.packageType != null &&
    !category.packageOptions.includes(input.packageType)
  ) {
    problems.push({ in: 'body', path: 'packageType', message: 'Not a package this category offers' });
  }

  if (problems[0]) throw new ValidationError(problems, problems[0].message);
}

/** A bin identifies one component, so a second one cannot be put in it. */
async function assertBinFree(binId: string | null, exceptId?: string): Promise<void> {
  if (binId === null) return;

  const holder = await componentsRepository.findActiveInBin(binId, exceptId);
  if (holder) {
    throw new ConflictError('BIN_OCCUPIED', `Bin already holds ${holder.sku}`);
  }
}

export const componentsService = {
  async list(
    query: ListComponentsQuery,
  ): Promise<{ components: ComponentResponse[]; meta: PageMeta }> {
    const { rows, total } = await componentsRepository.listWithStock(
      {
        q: query.q,
        categoryId: query.categoryId,
        isActive: query.isActive,
        isSystem: query.isSystem,
        inUse: query.inUse,
        lowStock: query.lowStock,
      },
      query.sort,
      query.dir,
      (query.page - 1) * query.limit,
      query.limit,
    );

    return {
      components: rows.map(toComponentResponse),
      meta: pageMeta(query.page, query.limit, total),
    };
  },

  async getById(id: string): Promise<ComponentResponse> {
    const row = await componentsRepository.findWithStock(id);
    if (!row) throw new NotFoundError('NOT_FOUND', 'No such component');
    return toComponentResponse(row);
  },

  async create(input: CreateComponentBody): Promise<ComponentResponse> {
    // Cross-module reads go service to service, never into another module's
    // repository.
    const category = await categoriesService.assertUsable(input.categoryId);
    assertComposable(category, input);
    const attributes = validAttributes(category.fields, input.attributes ?? {});

    const isTaken = async (sku: string) =>
      (await componentsRepository.findBySku(sku)) !== null;
    const sku =
      input.sku ??
      (await firstFreeSku(
        buildSku({
          category: category.name,
          name: input.name,
          value: input.value,
          packageType: input.packageType,
          variant: skuVariant(category.fields, attributes),
        }),
        isTaken,
      ));

    if (input.sku !== undefined && (await isTaken(sku))) {
      throw new ConflictError('DUPLICATE_SKU', 'That SKU is already in use');
    }

    const placement = await storageService.resolve('ASSEMBLY_HALL', input);
    await assertBinFree(placement.binId);

    const created = await componentsRepository.insert({
      sku,
      categoryId: input.categoryId,
      name: input.name,
      value: input.value ?? null,
      packageType: input.packageType ?? null,
      mountingType: input.mountingType ?? null,
      attributes,
      ...placement,
      mpn: input.mpn ?? null,
      description: input.description ?? null,
      unit: input.unit,
      reorderLevel: input.reorderLevel,
    });

    // Re-read so the derived stock figures come from one place.
    return this.getById(created.id);
  },

  async update(id: string, patch: UpdateComponentBody): Promise<ComponentResponse> {
    const existing = await componentsRepository.findById(id);
    if (!existing) throw new NotFoundError('NOT_FOUND', 'No such component');
    assertSystemEditable(existing, patch);

    // A category change invalidates the old category's values, so they are
    // re-checked against the new one even when the patch sends none.
    const isMoving = patch.categoryId !== undefined && patch.categoryId !== existing.categoryId;
    let attributes: Record<string, string> | undefined;
    if (isMoving || patch.attributes !== undefined) {
      const categoryId = patch.categoryId ?? existing.categoryId;
      const { fields } = isMoving
        ? await categoriesService.assertUsable(categoryId)
        : await categoriesService.getFields(categoryId);
      attributes = validAttributes(fields, patch.attributes ?? {});
    }

    // A changed value or package has to stay inside the category's axes too.
    if (patch.value !== undefined || patch.packageType !== undefined || isMoving) {
      const category = await categoriesService.assertUsable(patch.categoryId ?? existing.categoryId);
      assertComposable(category, {
        value: patch.value ?? existing.value,
        packageType: patch.packageType ?? existing.packageType,
      });
    }

    const placement = mentionsPlacement(patch)
      ? await storageService.resolve('ASSEMBLY_HALL', patch)
      : undefined;
    const isActive = patch.isActive ?? existing.isActive;
    if (isActive && (placement || !existing.isActive)) {
      await assertBinFree((placement ?? existing).binId, id);
    }

    /**
     * A component cannot be deactivated while stock sits on the shelf or an
     * active product still needs it (FR-MD-05 / EC-14) — hiding it from the
     * pickers would strand real inventory and break a buildable product.
     */
    if (patch.isActive === false && existing.isActive) {
      const [openBatches, bomUses] = await Promise.all([
        componentsRepository.countOpenBatches(id),
        componentsRepository.countActiveBomUses(id),
      ]);

      if (openBatches > 0 || bomUses > 0) {
        const reasons: string[] = [];
        if (openBatches > 0) reasons.push(`${openBatches} batch(es) still hold stock`);
        if (bomUses > 0) reasons.push(`it is in ${bomUses} active product BOM(s)`);
        throw new ConflictError('IN_USE', `Cannot deactivate: ${reasons.join(' and ')}`);
      }
    }

    await componentsRepository.update(id, {
      // SKU is deliberately absent — immutable after creation (FR-MD-03).
      ...(patch.categoryId === undefined ? {} : { categoryId: patch.categoryId }),
      ...(patch.name === undefined ? {} : { name: patch.name }),
      ...(patch.value === undefined ? {} : { value: patch.value }),
      ...(patch.packageType === undefined ? {} : { packageType: patch.packageType }),
      ...(patch.mountingType === undefined ? {} : { mountingType: patch.mountingType }),
      ...(attributes === undefined ? {} : { attributes: attributes as Prisma.InputJsonValue }),
      ...placement,
      ...(patch.mpn === undefined ? {} : { mpn: patch.mpn }),
      ...(patch.description === undefined ? {} : { description: patch.description }),
      ...(patch.unit === undefined ? {} : { unit: patch.unit }),
      ...(patch.reorderLevel === undefined ? {} : { reorderLevel: patch.reorderLevel }),
      ...(patch.isActive === undefined ? {} : { isActive: patch.isActive }),
    });

    return this.getById(id);
  },

  /** Throws unless every id exists and is active (INACTIVE_REFERENCE). */
  async assertAllUsable(componentIds: readonly string[]): Promise<void> {
    for (const componentId of componentIds) {
      const component = await componentsRepository.findById(componentId);
      if (!component) throw new NotFoundError('NOT_FOUND', `No such component: ${componentId}`);
      if (!component.isActive) {
        throw new ConflictError(
          'INACTIVE_REFERENCE',
          `Component ${component.sku} is deactivated`,
        );
      }
    }
  },
};
