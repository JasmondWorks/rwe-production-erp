import type { Supplier } from '@prisma/client';

import type { PartyResponse } from '@erp/contracts/modules/suppliers/dtos/index';

/** Explicit mapping, never a spread — a Prisma row is not a response. */
export function toPartyResponse(party: Supplier): PartyResponse {
  return {
    id: party.id,
    name: party.name,
    contactName: party.contactName,
    email: party.email,
    phone: party.phone,
    address: party.address,
    notes: party.notes,
    isActive: party.isActive,
    createdAt: party.createdAt.toISOString(),
    updatedAt: party.updatedAt.toISOString(),
  };
}
