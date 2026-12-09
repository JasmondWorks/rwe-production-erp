-- A sub-batch may record TWO bags for one component: a roll-over bridge and
-- the bag queued behind it.
--
-- The alternative was to close the bridge out as a sub-batch of a single unit,
-- which only works if that board can be set aside and labelled at the moment
-- it is built. Finished units here are logged in groups, so it could not be —
-- and a one-unit block would have claimed a precision the floor cannot
-- deliver. Quantities per bag are still recorded exactly; only the blast
-- radius of a recall widens, from one board to the block, which is the
-- radius every other component in that block already has.
--
-- Strictly more permissive, so no existing row can violate it.
DROP INDEX "ProductionSubBatchSource_subBatchId_componentId_key";

CREATE UNIQUE INDEX "ProductionSubBatchSource_subBatchId_componentId_componentBa_key"
  ON "ProductionSubBatchSource"("subBatchId", "componentId", "componentBatchId");

-- The dropped unique index was also serving lookups by sub-batch and
-- component; keep a plain index so those stay cheap.
CREATE INDEX "ProductionSubBatchSource_subBatchId_componentId_idx"
  ON "ProductionSubBatchSource"("subBatchId", "componentId");
