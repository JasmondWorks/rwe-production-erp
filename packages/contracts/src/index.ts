/**
 * The web app's single import point for request and response schemas, so both
 * sides validate identically (System Design Document section 9).
 *
 * Only Zod schemas and inferred types may be re-exported here — never a
 * service, repository or anything that imports Prisma, or the browser bundle
 * will try to pull in the database client.
 */

export {
  loginBody,
  changePasswordBody,
  userResponse,
  loginResponse,
  type LoginBody,
  type ChangePasswordBody,
  type UserResponse,
  type LoginResponse,
} from './modules/auth/dtos/index.js';

export {
  createUserBody,
  updateUserBody,
  listUsersQuery,
  createUserResponse,
  resetPasswordResponse,
  type CreateUserBody,
  type UpdateUserBody,
  type ListUsersQuery,
  type CreateUserResponse,
  type ResetPasswordResponse,
} from './modules/users/dtos/index.js';

export {
  createCategoryBody,
  updateCategoryBody,
  listCategoriesQuery,
  categoryResponse,
  categoryField,
  type CategoryField,
  type CreateCategoryBody,
  type UpdateCategoryBody,
  type ListCategoriesQuery,
  type CategoryResponse,
} from './modules/categories/dtos/index.js';

export {
  createManufacturerBody,
  updateManufacturerBody,
  listManufacturersQuery,
  manufacturerResponse,
  type CreateManufacturerBody,
  type UpdateManufacturerBody,
  type ListManufacturersQuery,
  type ManufacturerResponse,
} from './modules/manufacturers/dtos/index.js';

export {
  createSupplierBody,
  updateSupplierBody,
  listPartiesQuery,
  partyResponse,
  type CreateSupplierBody,
  type UpdateSupplierBody,
  type ListPartiesQuery,
  type PartyResponse,
} from './modules/suppliers/dtos/index.js';

export {
  createComponentBody,
  updateComponentBody,
  listComponentsQuery,
  componentResponse,
  mountingType,
  type MountingType,
  type CreateComponentBody,
  type UpdateComponentBody,
  type ListComponentsQuery,
  type ComponentResponse,
} from './modules/components/dtos/index.js';

export {
  createProductBody,
  updateProductBody,
  listProductsQuery,
  putBomBody,
  productResponse,
  productDetailResponse,
  productBaseOption,
  type CreateProductBody,
  type UpdateProductBody,
  type ListProductsQuery,
  type PutBomBody,
  type ProductResponse,
  type ProductDetailResponse,
  type ProductBaseOption,
} from './modules/products/dtos/index.js';

export {
  receiveShipmentBody,
  updateComponentBatchBody,
  receivedShipmentResponse,
  batchKind,
  listComponentBatchesQuery,
  adjustBatchBody,
  adjustmentReason,
  componentBatchResponse,
  codeParam,
  type ReceiveShipmentBody,
  type UpdateComponentBatchBody,
  type ReceivedShipmentResponse,
  type ListComponentBatchesQuery,
  type AdjustBatchBody,
  type ComponentBatchResponse,
} from './modules/component-batches/dtos/index.js';

export {
  productionStatus,
  sourceSelection,
  startProductionBody,
  closeSubBatchBody,
  swapSourcesBody,
  rollOverBody,
  simulateProductionBody,
  simulationResponse,
  listProductionQuery,
  productionResponse,
  productionDetailResponse,
  subBatchResponse,
  shortfallDetail,
  type StartProductionBody,
  type CloseSubBatchBody,
  type SwapSourcesBody,
  type RollOverBody,
  type SimulateProductionBody,
  type SimulationResponse,
  type ListProductionQuery,
  type ProductionResponse,
  type ProductionDetailResponse,
  type SubBatchResponse,
  type SourceView,
} from './modules/production/dtos/index.js';

export {
  traceCodeParam,
  subBatchTraceResponse,
  componentBatchTraceResponse,
  partyTraceResponse,
  type SubBatchTraceResponse,
  type ComponentBatchTraceResponse,
  type PartyTraceResponse,
} from './modules/trace/dtos/index.js';

export {
  storageArea,
  listStorageQuery,
  rackResponse,
  type StorageArea,
  type ListStorageQuery,
  type RackResponse,
} from './modules/storage/dtos/index.js';

export {
  dashboardResponse,
  type DashboardResponse,
} from './modules/dashboard/dtos/index.js';

export {
  id,
  idParam,
  dt,
  qty,
  nonNegQty,
  sku,
  email,
  roleEnum,
  pageQuery,
  PAGE_LIMIT_MAX,
  partyRef,
  isNestedPlacement,
  sortDir,
  type PartyRef,
  type Role,
} from './shared/schemas.js';

export { PERMISSIONS, type Permission } from './shared/permissions.js';

export {
  searchPartsQuery,
  partLookupResult,
  type SearchPartsQuery,
  type PartLookupResult,
} from './modules/parts-lookup/dtos/index.js';
