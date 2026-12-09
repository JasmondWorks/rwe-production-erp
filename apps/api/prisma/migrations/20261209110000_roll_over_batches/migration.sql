-- Roll-over bags: bridging a bag change without stranding the tail.
--
-- When a bag cannot cover one more unit, its remainder is combined with a
-- top-up from the replacement bag into a small bag holding exactly one unit's
-- worth. That bag feeds exactly one unit, so the tail's pieces land in one
-- identifiable unit rather than being smeared across a whole sub-batch — and
-- the leftover is consumed at the bag change instead of accumulating as dust.
--
-- The new enum value is added but not USED here: Postgres refuses to use a
-- value added in the same transaction, and Prisma runs a migration in one.

-- AlterEnum
ALTER TYPE "ComponentMovementType" ADD VALUE 'ROLL_OVER';

-- CreateEnum
CREATE TYPE "BatchKind" AS ENUM ('STANDARD', 'ROLL_OVER');

-- AlterTable: every existing bag is one as received, which the default covers.
ALTER TABLE "ComponentBatch" ADD COLUMN "kind" "BatchKind" NOT NULL DEFAULT 'STANDARD';

-- AlterTable: where the run continues once a roll-over bag is consumed, so a
-- bag change needs one action rather than two manual swaps.
ALTER TABLE "ProductionBatchSource" ADD COLUMN "queuedNextBatchId" TEXT;

-- CreateTable: what a roll-over was built from. The pieces are combined
-- physically; the record of where each came from is not.
CREATE TABLE "ComponentBatchPart" (
    "id" TEXT NOT NULL,
    "rollOverId" TEXT NOT NULL,
    "sourceBatchId" TEXT NOT NULL,
    "qty" INTEGER NOT NULL,

    CONSTRAINT "ComponentBatchPart_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ComponentBatchPart_sourceBatchId_idx" ON "ComponentBatchPart"("sourceBatchId");

-- CreateIndex
CREATE UNIQUE INDEX "ComponentBatchPart_rollOverId_sourceBatchId_key" ON "ComponentBatchPart"("rollOverId", "sourceBatchId");

-- AddForeignKey
ALTER TABLE "ComponentBatchPart" ADD CONSTRAINT "ComponentBatchPart_rollOverId_fkey" FOREIGN KEY ("rollOverId") REFERENCES "ComponentBatch"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ComponentBatchPart" ADD CONSTRAINT "ComponentBatchPart_sourceBatchId_fkey" FOREIGN KEY ("sourceBatchId") REFERENCES "ComponentBatch"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProductionBatchSource" ADD CONSTRAINT "ProductionBatchSource_queuedNextBatchId_fkey" FOREIGN KEY ("queuedNextBatchId") REFERENCES "ComponentBatch"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- A roll-over accounts for a positive quantity, and no bag is a part of itself.
ALTER TABLE "ComponentBatchPart"
  ADD CONSTRAINT "ComponentBatchPart_qty_positive" CHECK ("qty" > 0),
  ADD CONSTRAINT "ComponentBatchPart_not_self" CHECK ("rollOverId" <> "sourceBatchId");
