import { prisma, type Db } from '../../shared/db/prisma.js';

export const dashboardRepository = {
  /** Components at or below reorder level, worst first. */
  lowStock: (limit: number, db: Db = prisma) =>
    db.$queryRaw<
      {
        componentId: string;
        sku: string;
        name: string;
        value: string | null;
        onHand: number;
        reorderLevel: number;
        shortfall: number;
        total: bigint;
      }[]
    >`
      WITH stock AS (
        SELECT c."id" AS "componentId", c."sku", c."name", c."value", c."reorderLevel",
               COALESCE(SUM(cb."qtyRemaining"), 0)::int AS "onHand"
        FROM "Component" c
        LEFT JOIN "ComponentBatch" cb ON cb."componentId" = c."id"
        WHERE c."isActive" = true
        GROUP BY c."id", c."sku", c."name", c."value", c."reorderLevel"
      ), low AS (
        SELECT *, ("reorderLevel" - "onHand")::int AS "shortfall" FROM stock
        WHERE "onHand" <= "reorderLevel"
      )
      SELECT *, (SELECT COUNT(*) FROM low) AS "total"
      FROM low ORDER BY "shortfall" DESC, "sku" LIMIT ${limit}
    `,

  /** Runs in progress, with how many of their bags have run dry. */
  activeRuns: (limit: number, db: Db = prisma) =>
    db.$queryRaw<
      {
        id: string;
        code: string;
        productSku: string;
        plannedQty: number;
        goodSoFar: number;
        exhaustedSources: number;
        startedAt: Date | null;
        total: bigint;
      }[]
    >`
      WITH runs AS (
        SELECT
          pb."id", pb."code", p."sku" AS "productSku", pb."plannedQty", pb."startedAt",
          COALESCE((SELECT SUM(sb."goodQty") FROM "ProductionSubBatch" sb
                    WHERE sb."batchId" = pb."id"), 0)::int AS "goodSoFar",
          (SELECT COUNT(*) FROM "ProductionBatchSource" s
             JOIN "ComponentBatch" cb ON cb."id" = s."componentBatchId"
            WHERE s."batchId" = pb."id" AND s."supersededAt" IS NULL
              AND cb."qtyRemaining" = 0)::int AS "exhaustedSources"
        FROM "ProductionBatch" pb
        JOIN "Product" p ON p."id" = pb."productId"
        WHERE pb."status" = 'IN_PROGRESS'
      )
      SELECT *, (SELECT COUNT(*) FROM runs) AS "total"
      FROM runs ORDER BY "startedAt" DESC NULLS LAST LIMIT ${limit}
    `,

  recentDeliveries: (limit: number, db: Db = prisma) =>
    db.$queryRaw<
      { id: string; code: string; supplierName: string; arrivalDate: Date; bagCount: number }[]
    >`
      SELECT d."id", d."code", s."name" AS "supplierName", d."arrivalDate",
             (SELECT COUNT(*) FROM "ComponentBatch" cb WHERE cb."deliveryId" = d."id")::int AS "bagCount"
      FROM "Delivery" d
      JOIN "Supplier" s ON s."id" = d."supplierId"
      ORDER BY d."arrivalDate" DESC, d."code" DESC LIMIT ${limit}
    `,

  recentShipments: (limit: number, db: Db = prisma) =>
    db.$queryRaw<
      { id: string; code: string; distributorName: string; shippedAt: Date; totalQty: number }[]
    >`
      SELECT s."id", s."code", d."name" AS "distributorName", s."shippedAt",
             COALESCE((SELECT SUM(sl."qty") FROM "ShipmentLine" sl
                       WHERE sl."shipmentId" = s."id"), 0)::int AS "totalQty"
      FROM "Shipment" s
      JOIN "Distributor" d ON d."id" = s."distributorId"
      ORDER BY s."shippedAt" DESC, s."code" DESC LIMIT ${limit}
    `,

  /** Finished goods per product, derived from the finished ledger. */
  finishedStock: (db: Db = prisma) =>
    db.$queryRaw<
      { productId: string; sku: string; name: string; onHand: number; subBatchCount: number }[]
    >`
      SELECT p."id" AS "productId", p."sku", p."name",
             COALESCE(SUM(fm."qty"), 0)::int AS "onHand",
             COUNT(DISTINCT fm."subBatchId")::int AS "subBatchCount"
      FROM "Product" p
      LEFT JOIN "FinishedMovement" fm ON fm."productId" = p."id"
      GROUP BY p."id", p."sku", p."name"
      HAVING COALESCE(SUM(fm."qty"), 0) > 0
      ORDER BY p."sku"
    `,
};
