/**
 * Distributors reuse the supplier shapes verbatim (API Contracts section 3).
 * Re-exported rather than duplicated so the two cannot drift.
 */
export {
  createSupplierBody as createDistributorBody,
  updateSupplierBody as updateDistributorBody,
  listPartiesQuery,
  partyResponse,
  type CreateSupplierBody as CreateDistributorBody,
  type UpdateSupplierBody as UpdateDistributorBody,
  type ListPartiesQuery,
  type PartyResponse,
} from '../../suppliers/dtos/index.js';
