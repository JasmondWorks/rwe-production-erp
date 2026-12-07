export {
  productionStatus,
  startProductionBody as startProductionSchema,
  closeSubBatchBody as closeSubBatchSchema,
  swapSourcesBody as swapSourcesSchema,
  listProductionQuery,
} from "@erp/api/contracts";

export type {
  StartProductionBody as StartProductionValues,
  CloseSubBatchBody as CloseSubBatchValues,
  SwapSourcesBody as SwapSourcesValues,
  ProductionResponse as ProductionRun,
  ProductionDetailResponse as ProductionRunDetail,
  SubBatchResponse as SubBatch,
  SourceView,
} from "@erp/api/contracts";
