import type { Category, Prisma } from '@prisma/client';

import { ConflictError, NotFoundError } from '../../shared/errors/index.js';
import { pageMeta, type PageMeta } from '../../shared/http/respond.js';

import { categoriesRepository } from './categories.repository.js';
import type {
  CategoryField,
  CategoryResponse,
  CreateCategoryBody,
  ListCategoriesQuery,
  UpdateCategoryBody,
} from '@erp/contracts/modules/categories/dtos/index';

/** Written only through the validated DTO, so the stored shape is known. */
const toFields = (json: Prisma.JsonValue) => json as unknown as CategoryField[];
const toOptions = (json: Prisma.JsonValue) => (json ?? []) as unknown as string[];

type CategoryWithCount = Category & { _count: { components: number } };

function toCategoryResponse(category: CategoryWithCount): CategoryResponse {
  return {
    id: category.id,
    name: category.name,
    description: category.description,
    fields: toFields(category.fields),
    nameOptions: toOptions(category.nameOptions),
    valueOptions: toOptions(category.valueOptions),
    packageOptions: toOptions(category.packageOptions),
    isSystem: category.isSystem,
    isActive: category.isActive,
    componentCount: category._count.components,
    createdAt: category.createdAt.toISOString(),
    updatedAt: category.updatedAt.toISOString(),
  };
}

/**
 * A system category's name and fields are read-only. `fields` especially:
 * every component under it stores its attributes keyed by those field keys, so
 * dropping or re-keying one orphans values that are already printed on labels.
 * The description stays editable — it is prose, not structure.
 */
function assertSystemEditable(
  existing: { name: string; isSystem: boolean },
  patch: UpdateCategoryBody,
): void {
  if (!existing.isSystem) return;

  const locked = (['name', 'fields', 'nameOptions', 'valueOptions', 'packageOptions'] as const).filter(
    (field) => patch[field] !== undefined,
  );
  if (locked.length > 0) {
    throw new ConflictError(
      'SYSTEM_RECORD',
      `${existing.name} is a system category: ${locked.join(' and ')} cannot be changed`,
      locked.map((field) => ({ in: 'body', path: field, message: 'Read-only on a system category' })),
    );
  }
  if (patch.isActive === false) {
    throw new ConflictError(
      'SYSTEM_RECORD',
      `${existing.name} is a system category and cannot be deactivated`,
    );
  }
}

export const categoriesService = {
  async list(
    query: ListCategoriesQuery,
  ): Promise<{ categories: CategoryResponse[]; meta: PageMeta }> {
    const where: Prisma.CategoryWhereInput = {
      ...(query.isActive === undefined ? {} : { isActive: query.isActive }),
      ...(query.q ? { name: { contains: query.q, mode: 'insensitive' } } : {}),
    };

    const [rows, total] = await Promise.all([
      categoriesRepository.list(
        where,
        { [query.sort]: query.dir },
        (query.page - 1) * query.limit,
        query.limit,
      ),
      categoriesRepository.count(where),
    ]);

    return {
      categories: rows.map(toCategoryResponse),
      meta: pageMeta(query.page, query.limit, total),
    };
  },

  async create(input: CreateCategoryBody): Promise<CategoryResponse> {
    if (await categoriesRepository.findByName(input.name)) {
      throw new ConflictError('DUPLICATE_NAME', 'A category with that name already exists');
    }

    return toCategoryResponse(
      await categoriesRepository.insert({
        name: input.name,
        description: input.description ?? null,
        fields: (input.fields ?? []) as Prisma.InputJsonValue,
        nameOptions: (input.nameOptions ?? []) as Prisma.InputJsonValue,
        valueOptions: (input.valueOptions ?? []) as Prisma.InputJsonValue,
        packageOptions: (input.packageOptions ?? []) as Prisma.InputJsonValue,
      }),
    );
  },

  async update(id: string, patch: UpdateCategoryBody): Promise<CategoryResponse> {
    const existing = await categoriesRepository.findById(id);
    if (!existing) throw new NotFoundError('NOT_FOUND', 'No such category');
    assertSystemEditable(existing, patch);

    if (patch.name !== undefined && patch.name.toLowerCase() !== existing.name.toLowerCase()) {
      const clash = await categoriesRepository.findByName(patch.name);
      if (clash && clash.id !== id) {
        throw new ConflictError('DUPLICATE_NAME', 'A category with that name already exists');
      }
    }

    // Deactivating a category would orphan its components from every picker,
    // so it is blocked while any active component sits under it.
    if (patch.isActive === false && existing.isActive) {
      const active = await categoriesRepository.countActiveComponents(id);
      if (active > 0) {
        throw new ConflictError(
          'IN_USE',
          `${active} active component(s) are in this category`,
        );
      }
    }

    return toCategoryResponse(
      await categoriesRepository.update(id, {
        ...(patch.name === undefined ? {} : { name: patch.name }),
        ...(patch.description === undefined ? {} : { description: patch.description }),
        ...(patch.fields === undefined
          ? {}
          : { fields: patch.fields as Prisma.InputJsonValue }),
        ...(patch.nameOptions === undefined
          ? {}
          : { nameOptions: patch.nameOptions as Prisma.InputJsonValue }),
        ...(patch.valueOptions === undefined
          ? {}
          : { valueOptions: patch.valueOptions as Prisma.InputJsonValue }),
        ...(patch.packageOptions === undefined
          ? {}
          : { packageOptions: patch.packageOptions as Prisma.InputJsonValue }),
        ...(patch.isActive === undefined ? {} : { isActive: patch.isActive }),
      }),
    );
  },

  /** A category's fields, deactivated or not — for editing what is already in it. */
  async getFields(id: string): Promise<{ fields: CategoryField[] }> {
    const category = await categoriesRepository.findById(id);
    if (!category) throw new NotFoundError('NOT_FOUND', 'No such category');
    return { fields: toFields(category.fields) };
  },

  /** Returns the category's name and fields, which new components need. */
  async assertUsable(id: string): Promise<{
    name: string;
    fields: CategoryField[];
    nameOptions: string[];
    valueOptions: string[];
    packageOptions: string[];
  }> {
    const category = await categoriesRepository.findById(id);
    if (!category) throw new NotFoundError('NOT_FOUND', 'No such category');
    if (!category.isActive) {
      throw new ConflictError('INACTIVE_REFERENCE', 'That category is deactivated');
    }
    return {
      name: category.name,
      fields: toFields(category.fields),
      nameOptions: toOptions(category.nameOptions),
      valueOptions: toOptions(category.valueOptions),
      packageOptions: toOptions(category.packageOptions),
    };
  },
};
