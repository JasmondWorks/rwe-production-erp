-- Components are composed from a category's option sets rather than picked
-- from a pre-built catalogue of rows. The cross-product of value, package and
-- every rating is ~20.8 million combinations, so enumerating finished parts
-- can never be complete; holding the axes instead makes every valid
-- combination reachable.
ALTER TABLE "Category" ADD COLUMN "nameOptions" JSONB NOT NULL DEFAULT '[]';
ALTER TABLE "Category" ADD COLUMN "valueOptions" JSONB NOT NULL DEFAULT '[]';
ALTER TABLE "Category" ADD COLUMN "packageOptions" JSONB NOT NULL DEFAULT '[]';
