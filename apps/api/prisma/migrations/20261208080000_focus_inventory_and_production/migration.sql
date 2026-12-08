-- Narrows the system to its two core flows: logging a bag into inventory, and
-- running a production batch against an explicitly chosen set of bags.
--
-- The outbound half (Shipment, ShipmentLine, Distributor) and the Delivery
-- wrapper are removed. A bag is now logged directly, so the supplier lives on
-- the bag rather than on a delivery that grouped several of them.

-- Defensive: supplierId is already written onto every batch at creation, but a
-- row that somehow carried its supplier only through the delivery would lose
-- that provenance the moment the column drops. Backfill before dropping.
UPDATE "ComponentBatch" cb
   SET "supplierId" = d."supplierId"
  FROM "Delivery" d
 WHERE cb."deliveryId" = d."id"
   AND cb."supplierId" IS NULL;

-- The finished ledger records units LEAVING via SHIPMENT, and that value is
-- disappearing from the enum. Those rows carry negative quantities for units
-- that physically left the building, so deleting them would silently inflate
-- finished stock. They are converted to ADJUSTMENT instead, which keeps the
-- ledger's arithmetic intact while losing only the departure's label.
--
-- FinishedMovement is append-only at the database level, so the guard comes
-- off for the rewrite and goes straight back on.
DROP TRIGGER IF EXISTS "FinishedMovement_append_only" ON "FinishedMovement";

UPDATE "FinishedMovement"
   SET "type"   = 'ADJUSTMENT',
       "reason" = 'OTHER',
       "note"   = COALESCE("note" || ' | ', '')
                  || 'Was a SHIPMENT movement; shipments were removed from the system.'
 WHERE "type" = 'SHIPMENT';

-- AlterEnum
BEGIN;
CREATE TYPE "FinishedMovementType_new" AS ENUM ('PRODUCTION_OUTPUT', 'ADJUSTMENT');
ALTER TABLE "FinishedMovement" ALTER COLUMN "type" TYPE "FinishedMovementType_new" USING ("type"::text::"FinishedMovementType_new");
ALTER TYPE "FinishedMovementType" RENAME TO "FinishedMovementType_old";
ALTER TYPE "FinishedMovementType_new" RENAME TO "FinishedMovementType";
DROP TYPE "FinishedMovementType_old";
COMMIT;

CREATE TRIGGER "FinishedMovement_append_only"
  BEFORE DELETE OR UPDATE ON "FinishedMovement"
  FOR EACH ROW EXECUTE FUNCTION erp_reject_ledger_mutation();

-- DropForeignKey
ALTER TABLE "Delivery" DROP CONSTRAINT "Delivery_supplierId_fkey";

-- DropForeignKey
ALTER TABLE "Delivery" DROP CONSTRAINT "Delivery_createdById_fkey";

-- DropForeignKey
ALTER TABLE "ComponentBatch" DROP CONSTRAINT "ComponentBatch_deliveryId_fkey";

-- DropForeignKey
ALTER TABLE "FinishedMovement" DROP CONSTRAINT "FinishedMovement_shipmentLineId_fkey";

-- DropForeignKey
ALTER TABLE "Shipment" DROP CONSTRAINT "Shipment_distributorId_fkey";

-- DropForeignKey
ALTER TABLE "Shipment" DROP CONSTRAINT "Shipment_createdById_fkey";

-- DropForeignKey
ALTER TABLE "ShipmentLine" DROP CONSTRAINT "ShipmentLine_shipmentId_fkey";

-- DropForeignKey
ALTER TABLE "ShipmentLine" DROP CONSTRAINT "ShipmentLine_subBatchId_fkey";

-- DropIndex
DROP INDEX "ComponentBatch_deliveryId_idx";

-- DropIndex
DROP INDEX "FinishedMovement_shipmentLineId_key";

-- AlterTable
ALTER TABLE "ComponentBatch" DROP COLUMN "deliveryId";

-- AlterTable
ALTER TABLE "FinishedMovement" DROP COLUMN "shipmentLineId";

-- DropTable
DROP TABLE "Distributor";

-- DropTable
DROP TABLE "Delivery";

-- DropTable
DROP TABLE "Shipment";

-- DropTable
DROP TABLE "ShipmentLine";

