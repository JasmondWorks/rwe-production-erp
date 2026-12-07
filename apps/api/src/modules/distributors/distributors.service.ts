import type { Prisma } from '@prisma/client';

import { ConflictError, NotFoundError } from '../../shared/errors/index.js';
import { pageMeta, type PageMeta } from '../../shared/http/respond.js';
import { toPartyResponse } from '../suppliers/party.mapper.js';

import type {
  CreateDistributorBody,
  ListPartiesQuery,
  PartyResponse,
  UpdateDistributorBody,
} from '@erp/contracts/modules/distributors/dtos/index';
import { distributorsRepository } from './distributors.repository.js';

function buildWhere(query: ListPartiesQuery): Prisma.DistributorWhereInput {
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

export const distributorsService = {
  async list(
    query: ListPartiesQuery,
  ): Promise<{ distributors: PartyResponse[]; meta: PageMeta }> {
    const where = buildWhere(query);

    const [rows, total] = await Promise.all([
      distributorsRepository.list(
        where,
        { [query.sort]: query.dir },
        (query.page - 1) * query.limit,
        query.limit,
      ),
      distributorsRepository.count(where),
    ]);

    return {
      distributors: rows.map(toPartyResponse),
      meta: pageMeta(query.page, query.limit, total),
    };
  },

  async getById(id: string): Promise<PartyResponse> {
    const distributor = await distributorsRepository.findById(id);
    if (!distributor) throw new NotFoundError('NOT_FOUND', 'No such distributor');
    return toPartyResponse(distributor);
  },

  async create(input: CreateDistributorBody): Promise<PartyResponse> {
    if (await distributorsRepository.findByName(input.name)) {
      throw new ConflictError('DUPLICATE_NAME', 'A distributor with that name already exists');
    }

    return toPartyResponse(
      await distributorsRepository.insert({
        name: input.name,
        contactName: input.contactName ?? null,
        email: input.email ?? null,
        phone: input.phone ?? null,
        address: input.address ?? null,
        notes: input.notes ?? null,
      }),
    );
  },

  async update(id: string, patch: UpdateDistributorBody): Promise<PartyResponse> {
    const existing = await distributorsRepository.findById(id);
    if (!existing) throw new NotFoundError('NOT_FOUND', 'No such distributor');

    if (patch.name !== undefined && patch.name.toLowerCase() !== existing.name.toLowerCase()) {
      const clash = await distributorsRepository.findByName(patch.name);
      if (clash && clash.id !== id) {
        throw new ConflictError('DUPLICATE_NAME', 'A distributor with that name already exists');
      }
    }

    return toPartyResponse(
      await distributorsRepository.update(id, {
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

  /** Throws unless the distributor exists and is active (INACTIVE_REFERENCE). */
  async assertUsable(id: string): Promise<void> {
    const distributor = await distributorsRepository.findById(id);
    if (!distributor) throw new NotFoundError('NOT_FOUND', 'No such distributor');
    if (!distributor.isActive) {
      throw new ConflictError('INACTIVE_REFERENCE', 'That distributor is deactivated');
    }
  },
};
