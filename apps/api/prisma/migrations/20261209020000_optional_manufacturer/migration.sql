-- Who MADE a part is not always known at intake — a bag bought through a
-- broker may carry no maker's mark at all. Blocking the log over a fact nobody
-- has is the wrong trade, so manufacturer becomes optional.
--
-- Purely widening: every existing row keeps its manufacturer, nothing is
-- backfilled, and no data is lost. The FK becomes ON DELETE SET NULL to match
-- the now-nullable column.
--
-- NOTE for readers: five queries joined "Manufacturer" with an INNER JOIN and
-- became LEFT JOINs in the same change. Left as they were, a bag with no
-- manufacturer would silently vanish from the stock list, both trace queries,
-- recent intake and — worst — the production bag picker, so a bag could be
-- logged and then be impossible to build with.

-- DropForeignKey
ALTER TABLE "ComponentBatch" DROP CONSTRAINT "ComponentBatch_manufacturerId_fkey";

-- AlterTable
ALTER TABLE "ComponentBatch" ALTER COLUMN "manufacturerId" DROP NOT NULL;

-- AddForeignKey
ALTER TABLE "ComponentBatch" ADD CONSTRAINT "ComponentBatch_manufacturerId_fkey" FOREIGN KEY ("manufacturerId") REFERENCES "Manufacturer"("id") ON DELETE SET NULL ON UPDATE CASCADE;

