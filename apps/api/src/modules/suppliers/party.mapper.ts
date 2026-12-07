import type { Distributor, Supplier } from '@prisma/client';

import type { PartyResponse } from '@erp/contracts/modules/suppliers/dtos/index';

/** Shared by both party modules — explicit mapping, never a spread. */
export function toPartyResponse(party: Supplier | Distributor): PartyResponse {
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
