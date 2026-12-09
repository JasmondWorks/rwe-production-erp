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
      WHERE sbs."subBatchId" = ${subBatchId}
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
      WHERE sbs."componentBatchId" = ${componentBatchId}
      ORDER BY sb."code"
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
