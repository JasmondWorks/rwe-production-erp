import { Prisma } from '@prisma/client';

/**
 * Whether a component is one this site actually handles, as opposed to an
 * untouched entry in the seeded catalogue.
 *
 * The catalogue is ~950 components so that a BOM can name any standard part
 * without someone typing it first. That makes it a reference work, and a
 * reference work must not be mistaken for a stock list — every seeded row has
 * no stock and a non-zero reorder level, so counting the catalogue as
 * inventory reports every part in it as understocked.
 *
 * Four ways of having touched a part, any one of which is enough. It is
 * deliberately generous: a component placed in a bin ready for a delivery that
 * has not landed yet is in use, and so is one a product needs but nobody has
 * bought.
 *
 * ## Alias contract
 *
 * The fragment refers to the Component table as `c`, so the query embedding it
 * must alias it that way. It deliberately does NOT reference a joined on-hand
 * subquery, testing stock with its own EXISTS instead — that keeps it usable
 * from any query regardless of what else it joins, which is what lets the
 * components list and the dashboard share one definition rather than drifting.
 *
 * It lives in shared/ because two modules need it and a module never imports
 * another module's repository.
 */
export const COMPONENT_IN_USE = Prisma.sql`(
  c."isSystem" = false
  OR c."binId" IS NOT NULL
  OR EXISTS (
    SELECT 1 FROM "ComponentBatch" cb_use
    WHERE cb_use."componentId" = c."id" AND cb_use."qtyRemaining" > 0
  )
  OR EXISTS (
    SELECT 1 FROM "BomItem" bi_use
    JOIN "Product" p_use ON p_use."id" = bi_use."productId"
    WHERE bi_use."componentId" = c."id" AND p_use."isActive" = true
  )
)`;
