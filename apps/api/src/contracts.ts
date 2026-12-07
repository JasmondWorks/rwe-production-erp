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
  createDistributorBody,
  updateDistributorBody,
  type CreateDistributorBody,
  type UpdateDistributorBody,
} from './modules/distributors/dtos/index.js';

export {
  createComponentBody,
  updateComponentBody,
  listComponentsQuery,
  componentResponse,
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
  type CreateProductBody,
  type UpdateProductBody,
  type ListProductsQuery,
  type PutBomBody,
  type ProductResponse,
  type ProductDetailResponse,
} from './modules/products/dtos/index.js';

export {
  componentBatchInput,
  listComponentBatchesQuery,
  adjustBatchBody,
  adjustmentReason,
  componentBatchResponse,
  codeParam,
  type ComponentBatchInput,
  type ListComponentBatchesQuery,
  type AdjustBatchBody,
  type ComponentBatchResponse,
} from './modules/component-batches/dtos/index.js';

export {
  createDeliveryBody,
  listDeliveriesQuery,
  deliveryResponse,
  deliveryDetailResponse,
  type CreateDeliveryBody,
  type ListDeliveriesQuery,
  type DeliveryResponse,
  type DeliveryDetailResponse,
} from './modules/deliveries/dtos/index.js';

export {
  productionStatus,
  sourceSelection,
  startProductionBody,
  closeSubBatchBody,
  swapSourcesBody,
  listProductionQuery,
  productionResponse,
  productionDetailResponse,
  subBatchResponse,
  shortfallDetail,
  type StartProductionBody,
  type CloseSubBatchBody,
  type SwapSourcesBody,
  type ListProductionQuery,
  type ProductionResponse,
  type ProductionDetailResponse,
  type SubBatchResponse,
  type SourceView,
} from './modules/production/dtos/index.js';

export {
  createShipmentBody,
  listShipmentsQuery,
  shipmentResponse,
  shipmentDetailResponse,
  finishedStockQuery,
  finishedStockRow,
  type CreateShipmentBody,
  type ListShipmentsQuery,
  type ShipmentResponse,
  type ShipmentDetailResponse,
  type FinishedStockQuery,
  type FinishedStockRow,
} from './modules/shipments/dtos/index.js';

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
  sortDir,
  type Role,
} from './shared/schemas.js';

export { PERMISSIONS, type Permission } from './shared/permissions.js';
