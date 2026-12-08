import type { Prisma } from '@prisma/client';

import { ConflictError, NotFoundError } from '../../shared/errors/index.js';
import { pageMeta, type PageMeta } from '../../shared/http/respond.js';
import { prisma, type Db } from '../../shared/db/prisma.js';

import type { PartyRef } from '@erp/contracts/shared/schemas';

import type {
  CreateSupplierBody,
  ListPartiesQuery,
  PartyResponse,
  UpdateSupplierBody,
} from '@erp/contracts/modules/suppliers/dtos/index';
import { toPartyResponse } from './party.mapper.js';
import { suppliersRepository } from './suppliers.repository.js';

function buildWhere(query: ListPartiesQuery): Prisma.SupplierWhereInput {
  return {
    ...(query.isActive === undefined ? {} : { isActive: query.isActive }),
    ...(query.q
      ? {
          OR: [
            { name: { contains: query.q, mode: 'insensitive' } },
            { contactName: { contains: query.q, mode: 'insensitive' } },
            { email: { contains: query.q, mode: 'insensitive' } },
          ],
        }
      : {}),
  };
}

export const suppliersService = {
  async list(
    query: ListPartiesQuery,
  ): Promise<{ suppliers: PartyResponse[]; meta: PageMeta }> {
    const where = buildWhere(query);

    const [rows, total] = await Promise.all([
      suppliersRepository.list(
        where,
        { [query.sort]: query.dir },
        (query.page - 1) * query.limit,
        query.limit,
      ),
      suppliersRepository.count(where),
    ]);

    return {
      suppliers: rows.map(toPartyResponse),
      meta: pageMeta(query.page, query.limit, total),
    };
  },

  async getById(id: string): Promise<PartyResponse> {
    const supplier = await suppliersRepository.findById(id);
    if (!supplier) throw new NotFoundError('NOT_FOUND', 'No such supplier');
    return toPartyResponse(supplier);
  },

  async create(input: CreateSupplierBody): Promise<PartyResponse> {
    if (await suppliersRepository.findByName(input.name)) {
      throw new ConflictError('DUPLICATE_NAME', 'A supplier with that name already exists');
    }

    // Mapped field by field — never hand a request body to Prisma.
    return toPartyResponse(
      await suppliersRepository.insert({
        name: input.name,
        contactName: input.contactName ?? null,
        email: input.email ?? null,
        phone: input.phone ?? null,
        address: input.address ?? null,
        notes: input.notes ?? null,
      }),
    );
  },

  async update(id: string, patch: UpdateSupplierBody): Promise<PartyResponse> {
    const existing = await suppliersRepository.findById(id);
    if (!existing) throw new NotFoundError('NOT_FOUND', 'No such supplier');

    if (patch.name !== undefined && patch.name.toLowerCase() !== existing.name.toLowerCase()) {
      const clash = await suppliersRepository.findByName(patch.name);
      if (clash && clash.id !== id) {
        throw new ConflictError('DUPLICATE_NAME', 'A supplier with that name already exists');
      }
    }

    // Suppliers can always be deactivated — history is kept and lots keep
    // pointing at them (FR-MD-05 / EC-14).
    return toPartyResponse(
      await suppliersRepository.update(id, {
        ...(patch.name === undefined ? {} : { name: patch.name }),
        ...(patch.contactName === undefined ? {} : { contactName: patch.contactName }),
        ...(patch.email === undefined ? {} : { email: patch.email }),
        ...(patch.phone === undefined ? {} : { phone: patch.phone }),
        ...(patch.address === undefined ? {} : { address: patch.address }),
        ...(patch.notes === undefined ? {} : { notes: patch.notes }),
        ...(patch.isActive === undefined ? {} : { isActive: patch.isActive }),
      }),
    );
  },

  /** Throws unless the supplier exists and is active (INACTIVE_REFERENCE). */
  async assertUsable(id: string, db: Db = prisma): Promise<void> {
    const supplier = await suppliersRepository.findById(id, db);
    if (!supplier) throw new NotFoundError('NOT_FOUND', 'No such supplier');
    if (!supplier.isActive) {
      throw new ConflictError('INACTIVE_REFERENCE', 'That supplier is deactivated');
    }
  },

  /**
   * Turns a picked id or a typed name into a real supplier id, creating the
   * supplier when the name is new. See manufacturersService.resolveRef — a
   * typed name that already exists resolves to it rather than colliding.
   */
  async resolveRef(ref: PartyRef, db: Db = prisma): Promise<string> {
    if ('id' in ref) {
      await this.assertUsable(ref.id, db);
      return ref.id;
    }

    const existing = await suppliersRepository.findByName(ref.name, db);
    if (existing) return existing.id;

    const created = await suppliersRepository.insert({ name: ref.name }, db);
    return created.id;
  },
};
