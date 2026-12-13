-- Rack, location and bin become entities. They were text on Component and
-- ComponentBatch; every place already typed is carried over before the text
-- columns go.

-- CreateEnum
CREATE TYPE "StorageArea" AS ENUM ('ASSEMBLY_HALL', 'STORE');

-- CreateTable
CREATE TABLE "Rack" (
    "id" TEXT NOT NULL,
    "area" "StorageArea" NOT NULL,
    "name" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Rack_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Location" (
    "id" TEXT NOT NULL,
    "rackId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Location_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Bin" (
    "id" TEXT NOT NULL,
    "locationId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Bin_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Rack_area_name_key" ON "Rack"("area", "name");
CREATE UNIQUE INDEX "Location_rackId_name_key" ON "Location"("rackId", "name");
CREATE UNIQUE INDEX "Bin_locationId_name_key" ON "Bin"("locationId", "name");

-- AddForeignKey
ALTER TABLE "Location" ADD CONSTRAINT "Location_rackId_fkey" FOREIGN KEY ("rackId") REFERENCES "Rack"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Bin" ADD CONSTRAINT "Bin_locationId_fkey" FOREIGN KEY ("locationId") REFERENCES "Location"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AlterTable
ALTER TABLE "Component" ADD COLUMN "rackId" TEXT, ADD COLUMN "locationId" TEXT, ADD COLUMN "binId" TEXT;
ALTER TABLE "ComponentBatch" ADD COLUMN "rackId" TEXT, ADD COLUMN "locationId" TEXT, ADD COLUMN "binId" TEXT;

-- Carry over every place already recorded.
CREATE TEMP TABLE "_place" AS
  SELECT 'ASSEMBLY_HALL'::"StorageArea" AS "area", "rack", "location", "bin" FROM "Component"
  UNION
  SELECT 'STORE'::"StorageArea", "rack", "location", "bin" FROM "ComponentBatch";

INSERT INTO "Rack" ("id", "area", "name")
SELECT gen_random_uuid()::text, p."area", p."rack"
FROM (SELECT DISTINCT "area", "rack" FROM "_place" WHERE "rack" IS NOT NULL) p;

INSERT INTO "Location" ("id", "rackId", "name")
SELECT gen_random_uuid()::text, r."id", p."location"
FROM (SELECT DISTINCT "area", "rack", "location" FROM "_place" WHERE "location" IS NOT NULL) p
JOIN "Rack" r ON r."area" = p."area" AND r."name" = p."rack";

INSERT INTO "Bin" ("id", "locationId", "name")
SELECT gen_random_uuid()::text, l."id", p."bin"
FROM (SELECT DISTINCT "area", "rack", "location", "bin" FROM "_place" WHERE "bin" IS NOT NULL) p
JOIN "Rack" r ON r."area" = p."area" AND r."name" = p."rack"
JOIN "Location" l ON l."rackId" = r."id" AND l."name" = p."location";

DROP TABLE "_place";

UPDATE "Component" c SET "rackId" = r."id" FROM "Rack" r
 WHERE r."area" = 'ASSEMBLY_HALL' AND r."name" = c."rack";
UPDATE "Component" c SET "locationId" = l."id" FROM "Location" l
 WHERE l."rackId" = c."rackId" AND l."name" = c."location";
UPDATE "Component" c SET "binId" = b."id" FROM "Bin" b
 WHERE b."locationId" = c."locationId" AND b."name" = c."bin";

UPDATE "ComponentBatch" c SET "rackId" = r."id" FROM "Rack" r
 WHERE r."area" = 'STORE' AND r."name" = c."rack";
UPDATE "ComponentBatch" c SET "locationId" = l."id" FROM "Location" l
 WHERE l."rackId" = c."rackId" AND l."name" = c."location";
UPDATE "ComponentBatch" c SET "binId" = b."id" FROM "Bin" b
 WHERE b."locationId" = c."locationId" AND b."name" = c."bin";

-- Out with the text, and the rules that guarded it.
DROP INDEX "Component_one_per_bin";
ALTER TABLE "Component" DROP CONSTRAINT "Component_placement_nested";
ALTER TABLE "ComponentBatch" DROP CONSTRAINT "ComponentBatch_placement_nested";
ALTER TABLE "Component" DROP COLUMN "rack", DROP COLUMN "location", DROP COLUMN "bin";
ALTER TABLE "ComponentBatch" DROP COLUMN "rack", DROP COLUMN "location", DROP COLUMN "bin";

-- AddForeignKey
ALTER TABLE "Component" ADD CONSTRAINT "Component_rackId_fkey" FOREIGN KEY ("rackId") REFERENCES "Rack"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Component" ADD CONSTRAINT "Component_locationId_fkey" FOREIGN KEY ("locationId") REFERENCES "Location"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Component" ADD CONSTRAINT "Component_binId_fkey" FOREIGN KEY ("binId") REFERENCES "Bin"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "ComponentBatch" ADD CONSTRAINT "ComponentBatch_rackId_fkey" FOREIGN KEY ("rackId") REFERENCES "Rack"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "ComponentBatch" ADD CONSTRAINT "ComponentBatch_locationId_fkey" FOREIGN KEY ("locationId") REFERENCES "Location"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "ComponentBatch" ADD CONSTRAINT "ComponentBatch_binId_fkey" FOREIGN KEY ("binId") REFERENCES "Bin"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- rack > location > bin: no level without the one that contains it.
ALTER TABLE "Component" ADD CONSTRAINT "Component_placement_nested"
  CHECK (("locationId" IS NULL OR "rackId" IS NOT NULL) AND ("binId" IS NULL OR "locationId" IS NOT NULL));
ALTER TABLE "ComponentBatch" ADD CONSTRAINT "ComponentBatch_placement_nested"
  CHECK (("locationId" IS NULL OR "rackId" IS NOT NULL) AND ("binId" IS NULL OR "locationId" IS NOT NULL));

-- One assembly-hall bin identifies one active component.
CREATE UNIQUE INDEX "Component_one_per_bin"
  ON "Component" ("binId")
  WHERE "binId" IS NOT NULL AND "isActive";
