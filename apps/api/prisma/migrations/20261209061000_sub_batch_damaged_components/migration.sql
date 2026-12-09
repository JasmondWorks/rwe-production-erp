-- Damage at close-out is recorded against the individual component, never as a
-- scrapped board. It leaves the bag like any other draw, so it is drawn down,
-- but it is kept apart from qtyConsumed: folding it in would overstate how much
-- material each finished unit actually took.
--
-- Defaults to 0, so every sub-batch closed before this change reads as what it
-- was: all consumption, no recorded damage.
ALTER TABLE "ProductionSubBatchSource" ADD COLUMN "qtyDamaged" INTEGER NOT NULL DEFAULT 0;
