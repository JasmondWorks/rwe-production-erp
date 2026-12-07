-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "Role" AS ENUM ('ADMIN', 'STORE', 'PRODUCTION');

-- CreateEnum
CREATE TYPE "ProductionStatus" AS ENUM ('DRAFT', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "ComponentMovementType" AS ENUM ('RECEIPT', 'PRODUCTION_USE', 'ADJUSTMENT');

-- CreateEnum
CREATE TYPE "FinishedMovementType" AS ENUM ('PRODUCTION_OUTPUT', 'SHIPMENT', 'ADJUSTMENT');

-- CreateEnum
CREATE TYPE "AdjustmentReason" AS ENUM ('OPENING_BALANCE', 'COUNT_CORRECTION', 'DAMAGED', 'LOST', 'FOUND', 'OTHER');

-- CreateTable
CREATE TABLE "User" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "role" "Role" NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "mustChangePassword" BOOLEAN NOT NULL DEFAULT true,
    "tokenVersion" INTEGER NOT NULL DEFAULT 0,
    "lastLoginAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Category" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Category_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Manufacturer" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "website" TEXT,
    "contactName" TEXT,
    "email" TEXT,
    "phone" TEXT,
    "notes" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Manufacturer_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Supplier" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "contactName" TEXT,
    "email" TEXT,
    "phone" TEXT,
    "address" TEXT,
    "notes" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Supplier_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Distributor" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "contactName" TEXT,
    "email" TEXT,
    "phone" TEXT,
    "address" TEXT,
    "notes" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Distributor_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Component" (
    "id" TEXT NOT NULL,
    "sku" TEXT NOT NULL,
    "categoryId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "value" TEXT,
    "packageType" TEXT,
    "mpn" TEXT,
    "description" TEXT,
    "unit" TEXT NOT NULL DEFAULT 'pcs',
    "reorderLevel" INTEGER NOT NULL DEFAULT 0,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Component_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Product" (
    "id" TEXT NOT NULL,
    "sku" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Product_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BomItem" (
    "id" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "componentId" TEXT NOT NULL,
    "qtyPerUnit" INTEGER NOT NULL,

    CONSTRAINT "BomItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Delivery" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "supplierId" TEXT NOT NULL,
    "reference" TEXT,
    "departureDate" TIMESTAMP(3),
    "arrivalDate" TIMESTAMP(3) NOT NULL,
    "note" TEXT,
    "createdById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Delivery_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ComponentBatch" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "componentId" TEXT NOT NULL,
    "manufacturerId" TEXT NOT NULL,
    "deliveryId" TEXT,
    "supplierId" TEXT,
    "qtyReceived" INTEGER NOT NULL,
    "qtyRemaining" INTEGER NOT NULL,
    "lotRef" TEXT,
    "departureDate" TIMESTAMP(3),
    "arrivalDate" TIMESTAMP(3) NOT NULL,
    "unitCost" DECIMAL(14,4),
    "currency" VARCHAR(3),
    "note" TEXT,
    "createdById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ComponentBatch_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ComponentMovement" (
    "id" TEXT NOT NULL,
    "componentId" TEXT NOT NULL,
    "componentBatchId" TEXT NOT NULL,
    "qty" INTEGER NOT NULL,
    "type" "ComponentMovementType" NOT NULL,
    "subBatchId" TEXT,
    "reason" "AdjustmentReason",
    "note" TEXT,
    "createdById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ComponentMovement_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProductionBatch" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "status" "ProductionStatus" NOT NULL DEFAULT 'DRAFT',
    "plannedQty" INTEGER NOT NULL,
    "note" TEXT,
    "createdById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "startedAt" TIMESTAMP(3),
    "endedAt" TIMESTAMP(3),
    "cancelledAt" TIMESTAMP(3),

    CONSTRAINT "ProductionBatch_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProductionBomItem" (
    "id" TEXT NOT NULL,
    "batchId" TEXT NOT NULL,
    "componentId" TEXT NOT NULL,
    "qtyPerUnit" INTEGER NOT NULL,

    CONSTRAINT "ProductionBomItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProductionBatchSource" (
    "id" TEXT NOT NULL,
    "batchId" TEXT NOT NULL,
    "componentId" TEXT NOT NULL,
    "componentBatchId" TEXT NOT NULL,
    "selectedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "supersededAt" TIMESTAMP(3),

    CONSTRAINT "ProductionBatchSource_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProductionSubBatch" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "batchId" TEXT NOT NULL,
    "sequence" INTEGER NOT NULL,
    "goodQty" INTEGER NOT NULL,
    "scrapQty" INTEGER NOT NULL DEFAULT 0,
    "note" TEXT,
    "closedById" TEXT NOT NULL,
    "closedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ProductionSubBatch_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProductionSubBatchSource" (
    "id" TEXT NOT NULL,
    "subBatchId" TEXT NOT NULL,
    "componentId" TEXT NOT NULL,
    "componentBatchId" TEXT NOT NULL,
    "qtyConsumed" INTEGER NOT NULL,

    CONSTRAINT "ProductionSubBatchSource_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FinishedMovement" (
    "id" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "subBatchId" TEXT NOT NULL,
    "qty" INTEGER NOT NULL,
    "type" "FinishedMovementType" NOT NULL,
    "shipmentLineId" TEXT,
    "reason" "AdjustmentReason",
    "note" TEXT,
    "createdById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "FinishedMovement_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Shipment" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "distributorId" TEXT NOT NULL,
    "shippedAt" TIMESTAMP(3) NOT NULL,
    "reference" TEXT,
    "note" TEXT,
    "createdById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Shipment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ShipmentLine" (
    "id" TEXT NOT NULL,
    "shipmentId" TEXT NOT NULL,
    "subBatchId" TEXT NOT NULL,
    "qty" INTEGER NOT NULL,

    CONSTRAINT "ShipmentLine_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Counter" (
    "key" TEXT NOT NULL,
    "value" INTEGER NOT NULL,

    CONSTRAINT "Counter_pkey" PRIMARY KEY ("key")
);

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

-- CreateIndex
CREATE INDEX "User_role_isActive_idx" ON "User"("role", "isActive");

-- CreateIndex
CREATE UNIQUE INDEX "Category_name_key" ON "Category"("name");

-- CreateIndex
CREATE UNIQUE INDEX "Manufacturer_name_key" ON "Manufacturer"("name");

-- CreateIndex
CREATE UNIQUE INDEX "Supplier_name_key" ON "Supplier"("name");

-- CreateIndex
CREATE UNIQUE INDEX "Distributor_name_key" ON "Distributor"("name");

-- CreateIndex
CREATE UNIQUE INDEX "Component_sku_key" ON "Component"("sku");

-- CreateIndex
CREATE INDEX "Component_categoryId_idx" ON "Component"("categoryId");

-- CreateIndex
CREATE INDEX "Component_name_idx" ON "Component"("name");

-- CreateIndex
CREATE UNIQUE INDEX "Product_sku_key" ON "Product"("sku");

-- CreateIndex
CREATE UNIQUE INDEX "BomItem_productId_componentId_key" ON "BomItem"("productId", "componentId");

-- CreateIndex
CREATE UNIQUE INDEX "Delivery_code_key" ON "Delivery"("code");

-- CreateIndex
CREATE INDEX "Delivery_supplierId_arrivalDate_idx" ON "Delivery"("supplierId", "arrivalDate");

-- CreateIndex
CREATE INDEX "Delivery_code_idx" ON "Delivery"("code");

-- CreateIndex
CREATE UNIQUE INDEX "ComponentBatch_code_key" ON "ComponentBatch"("code");

-- CreateIndex
CREATE INDEX "ComponentBatch_componentId_arrivalDate_idx" ON "ComponentBatch"("componentId", "arrivalDate");

-- CreateIndex
CREATE INDEX "ComponentBatch_manufacturerId_idx" ON "ComponentBatch"("manufacturerId");

-- CreateIndex
CREATE INDEX "ComponentBatch_deliveryId_idx" ON "ComponentBatch"("deliveryId");

-- CreateIndex
CREATE INDEX "ComponentBatch_code_idx" ON "ComponentBatch"("code");

-- CreateIndex
CREATE INDEX "ComponentMovement_componentId_createdAt_idx" ON "ComponentMovement"("componentId", "createdAt");

-- CreateIndex
CREATE INDEX "ComponentMovement_componentBatchId_idx" ON "ComponentMovement"("componentBatchId");

-- CreateIndex
CREATE INDEX "ComponentMovement_subBatchId_idx" ON "ComponentMovement"("subBatchId");

-- CreateIndex
CREATE UNIQUE INDEX "ProductionBatch_code_key" ON "ProductionBatch"("code");

-- CreateIndex
CREATE INDEX "ProductionBatch_status_createdAt_idx" ON "ProductionBatch"("status", "createdAt");

-- CreateIndex
CREATE INDEX "ProductionBatch_productId_idx" ON "ProductionBatch"("productId");

-- CreateIndex
CREATE INDEX "ProductionBatch_code_idx" ON "ProductionBatch"("code");

-- CreateIndex
CREATE UNIQUE INDEX "ProductionBomItem_batchId_componentId_key" ON "ProductionBomItem"("batchId", "componentId");

-- CreateIndex
CREATE INDEX "ProductionBatchSource_batchId_componentId_idx" ON "ProductionBatchSource"("batchId", "componentId");

-- CreateIndex
CREATE INDEX "ProductionBatchSource_componentBatchId_idx" ON "ProductionBatchSource"("componentBatchId");

-- CreateIndex
CREATE UNIQUE INDEX "ProductionSubBatch_code_key" ON "ProductionSubBatch"("code");

-- CreateIndex
CREATE INDEX "ProductionSubBatch_code_idx" ON "ProductionSubBatch"("code");

-- CreateIndex
CREATE UNIQUE INDEX "ProductionSubBatch_batchId_sequence_key" ON "ProductionSubBatch"("batchId", "sequence");

-- CreateIndex
CREATE INDEX "ProductionSubBatchSource_componentBatchId_idx" ON "ProductionSubBatchSource"("componentBatchId");

-- CreateIndex
CREATE UNIQUE INDEX "ProductionSubBatchSource_subBatchId_componentId_key" ON "ProductionSubBatchSource"("subBatchId", "componentId");

-- CreateIndex
CREATE UNIQUE INDEX "FinishedMovement_shipmentLineId_key" ON "FinishedMovement"("shipmentLineId");

-- CreateIndex
CREATE INDEX "FinishedMovement_subBatchId_idx" ON "FinishedMovement"("subBatchId");

-- CreateIndex
CREATE INDEX "FinishedMovement_productId_idx" ON "FinishedMovement"("productId");

-- CreateIndex
CREATE UNIQUE INDEX "Shipment_code_key" ON "Shipment"("code");

-- CreateIndex
CREATE INDEX "Shipment_distributorId_shippedAt_idx" ON "Shipment"("distributorId", "shippedAt");

-- CreateIndex
CREATE INDEX "Shipment_code_idx" ON "Shipment"("code");

-- CreateIndex
CREATE INDEX "ShipmentLine_subBatchId_idx" ON "ShipmentLine"("subBatchId");

-- CreateIndex
CREATE UNIQUE INDEX "ShipmentLine_shipmentId_subBatchId_key" ON "ShipmentLine"("shipmentId", "subBatchId");

-- AddForeignKey
ALTER TABLE "Component" ADD CONSTRAINT "Component_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "Category"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BomItem" ADD CONSTRAINT "BomItem_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BomItem" ADD CONSTRAINT "BomItem_componentId_fkey" FOREIGN KEY ("componentId") REFERENCES "Component"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Delivery" ADD CONSTRAINT "Delivery_supplierId_fkey" FOREIGN KEY ("supplierId") REFERENCES "Supplier"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Delivery" ADD CONSTRAINT "Delivery_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ComponentBatch" ADD CONSTRAINT "ComponentBatch_componentId_fkey" FOREIGN KEY ("componentId") REFERENCES "Component"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ComponentBatch" ADD CONSTRAINT "ComponentBatch_manufacturerId_fkey" FOREIGN KEY ("manufacturerId") REFERENCES "Manufacturer"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ComponentBatch" ADD CONSTRAINT "ComponentBatch_deliveryId_fkey" FOREIGN KEY ("deliveryId") REFERENCES "Delivery"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ComponentBatch" ADD CONSTRAINT "ComponentBatch_supplierId_fkey" FOREIGN KEY ("supplierId") REFERENCES "Supplier"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ComponentBatch" ADD CONSTRAINT "ComponentBatch_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ComponentMovement" ADD CONSTRAINT "ComponentMovement_componentId_fkey" FOREIGN KEY ("componentId") REFERENCES "Component"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ComponentMovement" ADD CONSTRAINT "ComponentMovement_componentBatchId_fkey" FOREIGN KEY ("componentBatchId") REFERENCES "ComponentBatch"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ComponentMovement" ADD CONSTRAINT "ComponentMovement_subBatchId_fkey" FOREIGN KEY ("subBatchId") REFERENCES "ProductionSubBatch"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ComponentMovement" ADD CONSTRAINT "ComponentMovement_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProductionBatch" ADD CONSTRAINT "ProductionBatch_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProductionBatch" ADD CONSTRAINT "ProductionBatch_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProductionBomItem" ADD CONSTRAINT "ProductionBomItem_batchId_fkey" FOREIGN KEY ("batchId") REFERENCES "ProductionBatch"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProductionBomItem" ADD CONSTRAINT "ProductionBomItem_componentId_fkey" FOREIGN KEY ("componentId") REFERENCES "Component"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProductionBatchSource" ADD CONSTRAINT "ProductionBatchSource_batchId_fkey" FOREIGN KEY ("batchId") REFERENCES "ProductionBatch"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProductionBatchSource" ADD CONSTRAINT "ProductionBatchSource_componentId_fkey" FOREIGN KEY ("componentId") REFERENCES "Component"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProductionBatchSource" ADD CONSTRAINT "ProductionBatchSource_componentBatchId_fkey" FOREIGN KEY ("componentBatchId") REFERENCES "ComponentBatch"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProductionSubBatch" ADD CONSTRAINT "ProductionSubBatch_batchId_fkey" FOREIGN KEY ("batchId") REFERENCES "ProductionBatch"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProductionSubBatch" ADD CONSTRAINT "ProductionSubBatch_closedById_fkey" FOREIGN KEY ("closedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProductionSubBatchSource" ADD CONSTRAINT "ProductionSubBatchSource_subBatchId_fkey" FOREIGN KEY ("subBatchId") REFERENCES "ProductionSubBatch"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FinishedMovement" ADD CONSTRAINT "FinishedMovement_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FinishedMovement" ADD CONSTRAINT "FinishedMovement_subBatchId_fkey" FOREIGN KEY ("subBatchId") REFERENCES "ProductionSubBatch"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FinishedMovement" ADD CONSTRAINT "FinishedMovement_shipmentLineId_fkey" FOREIGN KEY ("shipmentLineId") REFERENCES "ShipmentLine"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FinishedMovement" ADD CONSTRAINT "FinishedMovement_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Shipment" ADD CONSTRAINT "Shipment_distributorId_fkey" FOREIGN KEY ("distributorId") REFERENCES "Distributor"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Shipment" ADD CONSTRAINT "Shipment_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ShipmentLine" ADD CONSTRAINT "ShipmentLine_shipmentId_fkey" FOREIGN KEY ("shipmentId") REFERENCES "Shipment"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ShipmentLine" ADD CONSTRAINT "ShipmentLine_subBatchId_fkey" FOREIGN KEY ("subBatchId") REFERENCES "ProductionSubBatch"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


-- ============================================================================
-- Invariants enforced by the database, not just by application code. These are
-- the last line of defence for the ledger: a bug in a service, a stray psql
-- session or a future migration cannot violate them.
-- ============================================================================

-- A bag can never go negative, nor hold more than it received.
ALTER TABLE "ComponentBatch"
  ADD CONSTRAINT "ComponentBatch_qtyRemaining_range"
  CHECK ("qtyRemaining" >= 0 AND "qtyRemaining" <= "qtyReceived"),
  ADD CONSTRAINT "ComponentBatch_qtyReceived_positive"
  CHECK ("qtyReceived" > 0);

-- A zero-quantity movement carries no information and would corrupt sums.
ALTER TABLE "ComponentMovement"
  ADD CONSTRAINT "ComponentMovement_qty_nonzero" CHECK ("qty" <> 0);

ALTER TABLE "FinishedMovement"
  ADD CONSTRAINT "FinishedMovement_qty_nonzero" CHECK ("qty" <> 0);

-- Quantities are whole, non-negative counts. A sub-batch of nothing is not a
-- sub-batch, so good + scrap must be positive even though either may be zero.
ALTER TABLE "ProductionBatch"
  ADD CONSTRAINT "ProductionBatch_plannedQty_positive" CHECK ("plannedQty" > 0);

ALTER TABLE "ProductionSubBatch"
  ADD CONSTRAINT "ProductionSubBatch_qty_nonneg"
  CHECK ("goodQty" >= 0 AND "scrapQty" >= 0),
  ADD CONSTRAINT "ProductionSubBatch_qty_positive"
  CHECK ("goodQty" + "scrapQty" > 0),
  ADD CONSTRAINT "ProductionSubBatch_sequence_positive" CHECK ("sequence" > 0);

ALTER TABLE "ProductionSubBatchSource"
  ADD CONSTRAINT "ProductionSubBatchSource_qty_positive" CHECK ("qtyConsumed" > 0);

ALTER TABLE "ShipmentLine"
  ADD CONSTRAINT "ShipmentLine_qty_positive" CHECK ("qty" > 0);

ALTER TABLE "BomItem"
  ADD CONSTRAINT "BomItem_qtyPerUnit_positive" CHECK ("qtyPerUnit" > 0);

ALTER TABLE "ProductionBomItem"
  ADD CONSTRAINT "ProductionBomItem_qtyPerUnit_positive" CHECK ("qtyPerUnit" > 0);

ALTER TABLE "Component"
  ADD CONSTRAINT "Component_reorderLevel_nonneg" CHECK ("reorderLevel" >= 0);

-- A transit window cannot run backwards.
ALTER TABLE "Delivery"
  ADD CONSTRAINT "Delivery_transit_window"
  CHECK ("departureDate" IS NULL OR "departureDate" <= "arrivalDate");

ALTER TABLE "ComponentBatch"
  ADD CONSTRAINT "ComponentBatch_transit_window"
  CHECK ("departureDate" IS NULL OR "departureDate" <= "arrivalDate");

-- ----------------------------------------------------------------------------
-- Exactly ONE active source bag per component per production run.
--
-- Prisma cannot express "unique where null", but this is the rule that keeps a
-- run's provenance unambiguous: swapping a bag must supersede the old row
-- before selecting a new one.
-- ----------------------------------------------------------------------------
CREATE UNIQUE INDEX "ProductionBatchSource_one_active_per_component"
  ON "ProductionBatchSource" ("batchId", "componentId")
  WHERE "supersededAt" IS NULL;

-- ----------------------------------------------------------------------------
-- The ledgers are append-only. Corrections are new rows, never edits.
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION erp_reject_ledger_mutation() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION
    'Table % is an append-only ledger; % is not permitted. Record a correcting movement instead.',
    TG_TABLE_NAME, TG_OP
    USING ERRCODE = 'restrict_violation';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER "ComponentMovement_append_only"
  BEFORE UPDATE OR DELETE ON "ComponentMovement"
  FOR EACH ROW EXECUTE FUNCTION erp_reject_ledger_mutation();

CREATE TRIGGER "FinishedMovement_append_only"
  BEFORE UPDATE OR DELETE ON "FinishedMovement"
  FOR EACH ROW EXECUTE FUNCTION erp_reject_ledger_mutation();

-- A closed sub-batch is an issued identity printed on physical units; its
-- quantities must never be rewritten.
CREATE TRIGGER "ProductionSubBatch_append_only"
  BEFORE UPDATE OR DELETE ON "ProductionSubBatch"
  FOR EACH ROW EXECUTE FUNCTION erp_reject_ledger_mutation();

CREATE TRIGGER "ProductionSubBatchSource_append_only"
  BEFORE UPDATE OR DELETE ON "ProductionSubBatchSource"
  FOR EACH ROW EXECUTE FUNCTION erp_reject_ledger_mutation();

-- ----------------------------------------------------------------------------
-- Selecting a source bag and reading open stock both scan only bags with
-- quantity left, so the partial index keeps consumed history off the hot path.
-- ----------------------------------------------------------------------------
CREATE INDEX "ComponentBatch_open_idx"
  ON "ComponentBatch" ("componentId", "arrivalDate")
  WHERE "qtyRemaining" > 0;

-- Names are unique ignoring case across every party and category.
DROP INDEX IF EXISTS "Supplier_name_key";
DROP INDEX IF EXISTS "Distributor_name_key";
DROP INDEX IF EXISTS "Manufacturer_name_key";
DROP INDEX IF EXISTS "Category_name_key";
CREATE UNIQUE INDEX "Supplier_name_lower_key" ON "Supplier" (LOWER("name"));
CREATE UNIQUE INDEX "Distributor_name_lower_key" ON "Distributor" (LOWER("name"));
CREATE UNIQUE INDEX "Manufacturer_name_lower_key" ON "Manufacturer" (LOWER("name"));
CREATE UNIQUE INDEX "Category_name_lower_key" ON "Category" (LOWER("name"));
