-- Components are composed from their category's option sets now, so nothing
-- creates a "system" component any more: every row is one somebody chose.
-- The flag's last job was letting the seed find and remove the rows the old
-- enumerated catalogue wrote, which has now run.
--
-- Any such row that survived did so because a batch, BOM line, movement or
-- production run references it, or because someone placed it in a bin. Those
-- are real inventory and simply become ordinary components here.
--
-- Category.isSystem is NOT affected: a seeded category's name, fields and
-- option sets stay read-only.
DROP INDEX IF EXISTS "Component_isSystem_idx";
ALTER TABLE "Component" DROP COLUMN "isSystem";
