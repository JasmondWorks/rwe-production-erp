-- Replaces the base-product/variant hierarchy from the previous migration
-- with a plain, symmetric "model" string: products sharing a value are
-- associated with each other, with none of them distinguished as a base the
-- others point at. The hierarchy turned out to be more structure than the
-- actual need ("these are the same model") called for.
ALTER TABLE "Product" DROP CONSTRAINT IF EXISTS "Product_baseProductId_fkey";
DROP INDEX IF EXISTS "Product_baseProductId_idx";
ALTER TABLE "Product" DROP COLUMN IF EXISTS "baseProductId";

ALTER TABLE "Product" ADD COLUMN "model" TEXT;
CREATE INDEX "Product_model_idx" ON "Product"("model");
