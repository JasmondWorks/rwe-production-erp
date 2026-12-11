-- Received shipments, several bags per batch, rack/location/bin placement,
-- mounting type, and per-category component fields.
--
-- Additive only: no existing column changes and no row is lost.

-- CreateEnum
CREATE TYPE "MountingType" AS ENUM ('THROUGH_HOLE', 'SMT');

-- AlterTable
ALTER TABLE "Category" ADD COLUMN "fields" JSONB NOT NULL DEFAULT '[]';

-- AlterTable
ALTER TABLE "Component"
  ADD COLUMN "mountingType" "MountingType",
  ADD COLUMN "attributes" JSONB NOT NULL DEFAULT '{}',
  ADD COLUMN "rack" TEXT,
  ADD COLUMN "location" TEXT,
  ADD COLUMN "bin" TEXT;

-- AlterTable
ALTER TABLE "ComponentBatch"
  ADD COLUMN "shipmentId" TEXT,
  ADD COLUMN "rack" TEXT,
  ADD COLUMN "location" TEXT,
  ADD COLUMN "bin" TEXT;

-- CreateTable
CREATE TABLE "ReceivedShipment" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "supplierId" TEXT NOT NULL,
    "departureDate" TIMESTAMP(3),
    "arrivalDate" TIMESTAMP(3) NOT NULL,
    "note" TEXT,
    "createdById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ReceivedShipment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ComponentBag" (
    "id" TEXT NOT NULL,
    "componentBatchId" TEXT NOT NULL,
    "sequence" INTEGER NOT NULL,
    "qty" INTEGER NOT NULL,

    CONSTRAINT "ComponentBag_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "ReceivedShipment_code_key" ON "ReceivedShipment"("code");

-- CreateIndex
CREATE INDEX "ReceivedShipment_supplierId_arrivalDate_idx" ON "ReceivedShipment"("supplierId", "arrivalDate");

-- CreateIndex
CREATE UNIQUE INDEX "ComponentBag_componentBatchId_sequence_key" ON "ComponentBag"("componentBatchId", "sequence");

-- CreateIndex
CREATE INDEX "ComponentBatch_shipmentId_idx" ON "ComponentBatch"("shipmentId");

-- AddForeignKey
ALTER TABLE "ReceivedShipment" ADD CONSTRAINT "ReceivedShipment_supplierId_fkey" FOREIGN KEY ("supplierId") REFERENCES "Supplier"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReceivedShipment" ADD CONSTRAINT "ReceivedShipment_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ComponentBatch" ADD CONSTRAINT "ComponentBatch_shipmentId_fkey" FOREIGN KEY ("shipmentId") REFERENCES "ReceivedShipment"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ComponentBag" ADD CONSTRAINT "ComponentBag_componentBatchId_fkey" FOREIGN KEY ("componentBatchId") REFERENCES "ComponentBatch"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- A bag that arrived held something.
ALTER TABLE "ComponentBag" ADD CONSTRAINT "ComponentBag_qty_positive" CHECK ("qty" > 0 AND "sequence" > 0);

-- rack > location > bin: no level without the one that contains it.
ALTER TABLE "Component" ADD CONSTRAINT "Component_placement_nested"
  CHECK (("location" IS NULL OR "rack" IS NOT NULL) AND ("bin" IS NULL OR "location" IS NOT NULL));
ALTER TABLE "ComponentBatch" ADD CONSTRAINT "ComponentBatch_placement_nested"
  CHECK (("location" IS NULL OR "rack" IS NOT NULL) AND ("bin" IS NULL OR "location" IS NOT NULL));

-- One assembly-hall bin identifies one component. Deactivated components give
-- theirs up. Batches are exempt: two batches may share a store bin.
CREATE UNIQUE INDEX "Component_one_per_bin"
  ON "Component" ("rack", "location", "bin")
  WHERE "bin" IS NOT NULL AND "isActive";

-- Every batch logged so far was exactly one bag.
INSERT INTO "ComponentBag" ("id", "componentBatchId", "sequence", "qty")
SELECT gen_random_uuid()::text, "id", 1, "qtyReceived" FROM "ComponentBatch";

-- Starting fields for common categories, all optional and editable on the
-- Categories tab. Matched by name; any other category starts with none.
UPDATE "Category" SET "fields" = '[
  {"key":"tolerance","label":"Tolerance","type":"select","options":["0.1%","0.5%","1%","2%","5%","10%"],"required":false},
  {"key":"power","label":"Power rating","type":"text","unit":"W","required":false}
]' WHERE "name" ILIKE 'resistor%';
UPDATE "Category" SET "fields" = '[
  {"key":"voltage","label":"Voltage rating","type":"number","unit":"V","required":false},
  {"key":"dielectric","label":"Type","type":"select","options":["Ceramic","Electrolytic","Tantalum","Film"],"required":false},
  {"key":"tolerance","label":"Tolerance","type":"select","options":["1%","2%","5%","10%","20%"],"required":false}
]' WHERE "name" ILIKE 'capacitor%';
UPDATE "Category" SET "fields" = '[
  {"key":"current","label":"Current rating","type":"number","unit":"A","required":false}
]' WHERE "name" ILIKE 'inductor%';
UPDATE "Category" SET "fields" = '[
  {"key":"voltage","label":"Reverse voltage","type":"number","unit":"V","required":false},
  {"key":"current","label":"Forward current","type":"number","unit":"A","required":false}
]' WHERE "name" ILIKE 'diode%';
UPDATE "Category" SET "fields" = '[
  {"key":"pins","label":"Pins","type":"number","required":false},
  {"key":"pitch","label":"Pitch","type":"number","unit":"mm","required":false}
]' WHERE "name" ILIKE 'connector%';
