-- A product can point at another product as its base — one level only, a
-- variant naming its base rather than a tree. Enforced in the service layer,
-- not here: a base with its own baseProductId would make "the base" of a
-- variant ambiguous to walk.
ALTER TABLE "Product" ADD COLUMN "baseProductId" TEXT;

CREATE INDEX "Product_baseProductId_idx" ON "Product"("baseProductId");

ALTER TABLE "Product" ADD CONSTRAINT "Product_baseProductId_fkey"
  FOREIGN KEY ("baseProductId") REFERENCES "Product"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;
