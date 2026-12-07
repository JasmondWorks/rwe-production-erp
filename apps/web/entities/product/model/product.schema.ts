export {
  createProductBody as createProductSchema,
  updateProductBody as updateProductSchema,
  putBomBody as putBomSchema,
  listProductsQuery,
} from "@erp/api/contracts";

export type {
  CreateProductBody as CreateProductValues,
  UpdateProductBody as UpdateProductValues,
  PutBomBody as PutBomValues,
  ProductResponse as Product,
  ProductDetailResponse as ProductDetail,
} from "@erp/api/contracts";
