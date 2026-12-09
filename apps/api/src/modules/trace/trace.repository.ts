import { Prisma } from '@prisma/client';

import { prisma, type Db } from '../../shared/db/prisma.js';

/**
 * The trace joins. All of them read ProductionSubBatchSource, the immutable
 * snapshot written when a sub-batch closes — never a recomputation.
 */

export interface BagOriginRow {
  componentBatchId: string;
  batchCode: string;
  componentId: string;
  componentSku: string;
  componentName: string;
  componentValue: string | null;
  manufacturerId: string | null;
  manufacturerName: string | null;
  supplierId: string | null;
  supplierName: string | null;
  lotRef: string | null;
  departureDate: Date | null;
  arrivalDate: Date;
  qtyReceived: number;
  qtyRemaining: number;
}

const SELECT_BAG = Prisma.sql`
  SELECT
    cb."id" AS "componentBatchId", cb."code" AS "batchCode",
    c."id" AS "componentId", c."sku" AS "componentSku",
    c."name" AS "componentName", c."value" AS "componentValue",
    m."id" AS "manufacturerId", m."name" AS "manufacturerName",
    s."id" AS "supplierId", s."name" AS "supplierName",
    cb."lotRef", cb."departureDate", cb."arrivalDate",
    cb."qtyReceived", cb."qtyRemaining"
  FROM "ComponentBatch" cb
  JOIN "Component" c ON c."id" = cb."componentId"
  LEFT JOIN "Manufacturer" m ON m."id" = cb."manufacturerId"
  LEFT JOIN "Supplier" s ON s."id" = cb."supplierId"
`;

export interface SubBatchHeadRow {
  id: string;
  code: string;
  sequence: number;
  runCode: string;
  runStatus: string;
  productId: string;
  productSku: string;
  productName: string;
  goodQty: number;
  scrapQty: number;
  closedById: string;
  closedByName: string;
  closedAt: Date;
}

export const traceRepository = {
  async subBatchHead(code: string, db: Db = prisma): Promise<SubBatchHeadRow | null> {
    const rows = await db.$queryRaw<SubBatchHeadRow[]>`
      SELECT
        sb."id", sb."code", sb."sequence",
        pb."code" AS "runCode", pb."status"::text AS "runStatus",
        p."id" AS "productId", p."sku" AS "productSku", p."name" AS "productName",
        sb."goodQty", sb."scrapQty",
        sb."closedById", u."name" AS "closedByName", sb."closedAt"
      FROM "ProductionSubBatch" sb
      JOIN "ProductionBatch" pb ON pb."id" = sb."batchId"
      JOIN "Product" p ON p."id" = pb."productId"
      JOIN "User" u ON u."id" = sb."closedById"
      WHERE sb."code" = ${code}
      LIMIT 1
    `;
    return rows[0] ?? null;
  },

  /** What went into one sub-batch, from the snapshot. */
  consumptionForSubBatch: (subBatchId: string, db: Db = prisma) =>
    db.$queryRaw<(BagOriginRow & { qtyConsumed: number })[]>`
      SELECT b.*, sbs."qtyConsumed"
      FROM "ProductionSubBatchSource" sbs
      JOIN (${SELECT_BAG}) b ON b."componentBatchId" = sbs."componentBatchId"
      -- Damage-only rows consumed nothing into a unit, so they are not part of
      -- what this sub-batch is made of.
      WHERE sbs."subBatchId" = ${subBatchId} AND sbs."qtyConsumed" > 0
      ORDER BY b."componentSku"
    `,

  async bagByCode(code: string, db: Db = prisma): Promise<BagOriginRow | null> {
    const rows = await db.$queryRaw<BagOriginRow[]>`
      ${SELECT_BAG} WHERE cb."code" = ${code} LIMIT 1
    `;
    return rows[0] ?? null;
  },

  /** Every sub-batch that consumed a given bag — the forward recall step. */
  subBatchesForBag: (componentBatchId: string, db: Db = prisma) =>
    db.$queryRaw<
      {
        subBatchId: string;
        subBatchCode: string;
        runCode: string;
        productId: string;
        productSku: string;
        productName: string;
        goodQty: number;
        qtyConsumed: number;
        closedAt: Date;
      }[]
    >`
      SELECT
        sb."id" AS "subBatchId", sb."code" AS "subBatchCode",
        pb."code" AS "runCode",
        p."id" AS "productId", p."sku" AS "productSku", p."name" AS "productName",
        sb."goodQty", sbs."qtyConsumed", sb."closedAt"
      FROM "ProductionSubBatchSource" sbs
      JOIN "ProductionSubBatch" sb ON sb."id" = sbs."subBatchId"
      JOIN "ProductionBatch" pb ON pb."id" = sb."batchId"
      JOIN "Product" p ON p."id" = pb."productId"
      -- A bag that only contributed damage did not go into these units.
      WHERE sbs."qtyConsumed" > 0
        AND (
          sbs."componentBatchId" = ${componentBatchId}
          -- ...or the bag's pieces reached the unit through a roll-over. This
          -- is the recall path that would otherwise go silently missing: the
          -- bridge is a different bag, so a direct match finds nothing and the
          -- units built from the tail would be reported as unaffected.
          OR sbs."componentBatchId" IN (
            SELECT part."rollOverId"
            FROM "ComponentBatchPart" part
            WHERE part."sourceBatchId" = ${componentBatchId}
          )
        )
      ORDER BY sb."code"
    `,

  /**
   * For a set of bags, the roll-over bridges each one fed.
   *
   * Lets a trace say "these units contain this bag's pieces by way of
   * RO-2026-0001" rather than presenting an unexplained jump.
   */
  rollOverBridgesFor: (componentBatchId: string, db: Db = prisma) =>
    db.$queryRaw<{ rollOverId: string; rollOverCode: string; qty: number }[]>`
      SELECT part."rollOverId", ro."code" AS "rollOverCode", part."qty"
      FROM "ComponentBatchPart" part
      JOIN "ComponentBatch" ro ON ro."id" = part."rollOverId"
      WHERE part."sourceBatchId" = ${componentBatchId}
      ORDER BY ro."code"
    `,

  /**
   * What a roll-over bag was built from, for a trace that lands on one.
   *
   * Without this a backward trace stops at a bag with no manufacturer and no
   * supplier, which is exactly where the provenance question is being asked.
   */
  partsOfRollOver: (rollOverIds: readonly string[], db: Db = prisma) =>
    rollOverIds.length === 0
      ? Promise.resolve(
          [] as {
            rollOverId: string;
            componentBatchId: string;
            batchCode: string;
            manufacturer: string | null;
            supplier: string | null;
            lotRef: string | null;
            qty: number;
          }[],
        )
      : db.$queryRaw<
          {
            rollOverId: string;
            componentBatchId: string;
            batchCode: string;
            manufacturer: string | null;
            supplier: string | null;
            lotRef: string | null;
            qty: number;
          }[]
        >`
          SELECT
            part."rollOverId", part."sourceBatchId" AS "componentBatchId",
            src."code" AS "batchCode", m."name" AS "manufacturer",
            sup."name" AS "supplier", src."lotRef", part."qty"
          FROM "ComponentBatchPart" part
          JOIN "ComponentBatch" src ON src."id" = part."sourceBatchId"
          LEFT JOIN "Manufacturer" m ON m."id" = src."manufacturerId"
          LEFT JOIN "Supplier" sup ON sup."id" = src."supplierId"
          WHERE part."rollOverId" = ANY(${rollOverIds}::text[])
          ORDER BY src."code"
        `,

  /** Every bag from one manufacturer or supplier. */
  bagsForParty: (
    kind: 'MANUFACTURER' | 'SUPPLIER',
    partyId: string,
    db: Db = prisma,
  ) =>
    kind === 'MANUFACTURER'
      ? db.$queryRaw<BagOriginRow[]>`
          ${SELECT_BAG} WHERE cb."manufacturerId" = ${partyId}
          ORDER BY cb."arrivalDate" DESC, cb."code"
        `
      : db.$queryRaw<BagOriginRow[]>`
          ${SELECT_BAG} WHERE cb."supplierId" = ${partyId}
          ORDER BY cb."arrivalDate" DESC, cb."code"
        `,

  /** Sub-batch codes per bag, for the party overview. */
  subBatchCodesForBags: (componentBatchIds: readonly string[], db: Db = prisma) =>
    componentBatchIds.length === 0
      ? Promise.resolve([] as { componentBatchId: string; subBatchId: string; subBatchCode: string }[])
      : db.$queryRaw<{ componentBatchId: string; subBatchId: string; subBatchCode: string }[]>`
          SELECT sbs."componentBatchId", sb."id" AS "subBatchId", sb."code" AS "subBatchCode"
          FROM "ProductionSubBatchSource" sbs
          JOIN "ProductionSubBatch" sb ON sb."id" = sbs."subBatchId"
          WHERE sbs."componentBatchId" = ANY(${componentBatchIds}::text[])
          ORDER BY sb."code"
        `,
};
