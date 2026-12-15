-- Marks the seeded catalogue. Existing rows are user-created by definition,
-- so the default of false is correct for everything already in the table.
ALTER TABLE "Category" ADD COLUMN "isSystem" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "Component" ADD COLUMN "isSystem" BOOLEAN NOT NULL DEFAULT false;

-- The components list filters on it ("custom only"), alongside the existing
-- category and active filters.
CREATE INDEX "Component_isSystem_idx" ON "Component"("isSystem");
