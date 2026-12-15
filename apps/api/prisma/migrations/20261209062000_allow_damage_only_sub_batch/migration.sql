-- A close-out that records only damaged components has no units at all, which
-- the old CHECK forbade. The rule it enforced -- a sub-batch must record
-- SOMETHING -- now spans two tables (units here, damage on the source rows), so
-- it is no longer expressible as a CHECK and lives in closeSubBatchBody's
-- refine instead. Non-negativity, which a CHECK can still guarantee, stays.
ALTER TABLE "ProductionSubBatch"
  DROP CONSTRAINT "ProductionSubBatch_qty_positive";

-- Likewise per source row: a damage-only row consumes nothing into a unit, so
-- the test becomes "this row accounts for some quantity", either built or
-- damaged, with neither allowed to go negative.
ALTER TABLE "ProductionSubBatchSource"
  DROP CONSTRAINT "ProductionSubBatchSource_qty_positive",
  ADD CONSTRAINT "ProductionSubBatchSource_qty_nonneg"
  CHECK ("qtyConsumed" >= 0 AND "qtyDamaged" >= 0),
  ADD CONSTRAINT "ProductionSubBatchSource_qty_accounted"
  CHECK ("qtyConsumed" + "qtyDamaged" > 0);
