import { ConflictError, NotFoundError } from '../../shared/errors/index.js';
import { pageMeta, type PageMeta } from '../../shared/http/respond.js';
import { categoriesService } from '../categories/categories.service.js';

import { componentsRepository, type ComponentRow } from './components.repository.js';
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
    mpn: row.mpn,
    description: row.description,
    unit: row.unit,
    reorderLevel: row.reorderLevel,
    isActive: row.isActive,
    onHand: row.onHand,
    openBatchCount: row.openBatchCount,
    isLow: row.onHand <= row.reorderLevel,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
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
    await categoriesService.assertUsable(input.categoryId);

    if (await componentsRepository.findBySku(input.sku)) {
      throw new ConflictError('DUPLICATE_SKU', 'That SKU is already in use');
    }

    const created = await componentsRepository.insert({
      sku: input.sku,
      category: { connect: { id: input.categoryId } },
      name: input.name,
      value: input.value ?? null,
      packageType: input.packageType ?? null,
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

    if (patch.categoryId !== undefined && patch.categoryId !== existing.categoryId) {
      await categoriesService.assertUsable(patch.categoryId);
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
      ...(patch.categoryId === undefined
        ? {}
        : { category: { connect: { id: patch.categoryId } } }),
      ...(patch.name === undefined ? {} : { name: patch.name }),
      ...(patch.value === undefined ? {} : { value: patch.value }),
      ...(patch.packageType === undefined ? {} : { packageType: patch.packageType }),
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
