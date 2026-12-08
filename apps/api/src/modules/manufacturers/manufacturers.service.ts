import type { Manufacturer, Prisma } from '@prisma/client';

import { ConflictError, NotFoundError } from '../../shared/errors/index.js';
import { pageMeta, type PageMeta } from '../../shared/http/respond.js';

import { prisma, type Db } from '../../shared/db/prisma.js';

import type { PartyRef } from '@erp/contracts/shared/schemas';
import type {
  CreateManufacturerBody,
  ListManufacturersQuery,
  ManufacturerResponse,
  UpdateManufacturerBody,
} from '@erp/contracts/modules/manufacturers/dtos/index';
import { manufacturersRepository } from './manufacturers.repository.js';

type ManufacturerWithCount = Manufacturer & { _count: { componentBatches: number } };

function toManufacturerResponse(row: ManufacturerWithCount): ManufacturerResponse {
  return {
    id: row.id,
    name: row.name,
    website: row.website,
    contactName: row.contactName,
    email: row.email,
    phone: row.phone,
    notes: row.notes,
    isActive: row.isActive,
    batchCount: row._count.componentBatches,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export const manufacturersService = {
  async list(
    query: ListManufacturersQuery,
  ): Promise<{ manufacturers: ManufacturerResponse[]; meta: PageMeta }> {
    const where: Prisma.ManufacturerWhereInput = {
      ...(query.isActive === undefined ? {} : { isActive: query.isActive }),
      ...(query.q
        ? {
            OR: [
              { name: { contains: query.q, mode: 'insensitive' } },
              { contactName: { contains: query.q, mode: 'insensitive' } },
            ],
          }
        : {}),
    };

    const [rows, total] = await Promise.all([
      manufacturersRepository.list(
        where,
        { [query.sort]: query.dir },
        (query.page - 1) * query.limit,
        query.limit,
      ),
      manufacturersRepository.count(where),
    ]);

    return {
      manufacturers: rows.map(toManufacturerResponse),
      meta: pageMeta(query.page, query.limit, total),
    };
  },

  async getById(id: string): Promise<ManufacturerResponse> {
    const row = await manufacturersRepository.findById(id);
    if (!row) throw new NotFoundError('NOT_FOUND', 'No such manufacturer');
    return toManufacturerResponse({ ...row, _count: { componentBatches: 0 } });
  },

  async create(input: CreateManufacturerBody): Promise<ManufacturerResponse> {
    if (await manufacturersRepository.findByName(input.name)) {
      throw new ConflictError(
        'DUPLICATE_NAME',
        'A manufacturer with that name already exists',
      );
    }

    return toManufacturerResponse(
      await manufacturersRepository.insert({
        name: input.name,
        website: input.website ?? null,
        contactName: input.contactName ?? null,
        email: input.email ?? null,
        phone: input.phone ?? null,
        notes: input.notes ?? null,
      }),
    );
  },

  async update(id: string, patch: UpdateManufacturerBody): Promise<ManufacturerResponse> {
    const existing = await manufacturersRepository.findById(id);
    if (!existing) throw new NotFoundError('NOT_FOUND', 'No such manufacturer');

    if (patch.name !== undefined && patch.name.toLowerCase() !== existing.name.toLowerCase()) {
      const clash = await manufacturersRepository.findByName(patch.name);
      if (clash && clash.id !== id) {
        throw new ConflictError(
          'DUPLICATE_NAME',
          'A manufacturer with that name already exists',
        );
      }
    }

    // Hidden from pickers but history is kept, so deactivating is only blocked
    // while bags from them still hold stock (EC-14).
    if (patch.isActive === false && existing.isActive) {
      const open = await manufacturersRepository.countOpenBatches(id);
      if (open > 0) {
        throw new ConflictError('IN_USE', `${open} component batch(es) still hold stock`);
      }
    }

    return toManufacturerResponse(
      await manufacturersRepository.update(id, {
        ...(patch.name === undefined ? {} : { name: patch.name }),
        ...(patch.website === undefined ? {} : { website: patch.website }),
        ...(patch.contactName === undefined ? {} : { contactName: patch.contactName }),
        ...(patch.email === undefined ? {} : { email: patch.email }),
        ...(patch.phone === undefined ? {} : { phone: patch.phone }),
        ...(patch.notes === undefined ? {} : { notes: patch.notes }),
        ...(patch.isActive === undefined ? {} : { isActive: patch.isActive }),
      }),
    );
  },

  async assertUsable(id: string, db: Db = prisma): Promise<void> {
    const row = await manufacturersRepository.findById(id, db);
    if (!row) throw new NotFoundError('NOT_FOUND', 'No such manufacturer');
    if (!row.isActive) {
      throw new ConflictError('INACTIVE_REFERENCE', 'That manufacturer is deactivated');
    }
  },

  /**
   * Turns a picked id or a typed name into a real manufacturer id, creating
   * the manufacturer when the name is new.
   *
   * A typed name that already exists RESOLVES to it rather than colliding:
   * someone logging a bag typed a name, they did not ask to create a
   * duplicate, and names are matched case-insensitively for the same reason.
   */
  async resolveRef(ref: PartyRef, db: Db = prisma): Promise<string> {
    if ('id' in ref) {
      await this.assertUsable(ref.id, db);
      return ref.id;
    }

    const existing = await manufacturersRepository.findByName(ref.name, db);
    if (existing) return existing.id;

    const created = await manufacturersRepository.insert({ name: ref.name }, db);
    return created.id;
  },
};
