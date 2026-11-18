-- Add managed floors without dropping tables or historical orders.
CREATE TABLE "Floor" (
    "id" UUID NOT NULL,
    "name" VARCHAR(60) NOT NULL,
    "nameKey" VARCHAR(60) NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "Floor_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "Floor_name_key" ON "Floor"("name");
CREATE UNIQUE INDEX "Floor_nameKey_key" ON "Floor"("nameKey");
CREATE INDEX "Floor_sortOrder_name_idx" ON "Floor"("sortOrder", "name");

-- Merge case/whitespace variants deterministically into one canonical label.
-- PostgreSQL POSIX whitespace also handles tabs/newlines from legacy imports.
UPDATE "RestaurantTable"
SET "section" = NULL
WHERE "section" IS NOT NULL AND regexp_replace("section", '^\s+|\s+$', '', 'g') = '';
INSERT INTO "Floor" ("id", "name", "nameKey", "updatedAt")
SELECT gen_random_uuid(), MIN(regexp_replace("section", '^\s+|\s+$', '', 'g')),
       lower(regexp_replace("section", '^\s+|\s+$', '', 'g')), CURRENT_TIMESTAMP
FROM "RestaurantTable"
WHERE "section" IS NOT NULL
GROUP BY lower(regexp_replace("section", '^\s+|\s+$', '', 'g'));
UPDATE "RestaurantTable" AS t
SET "section" = f."name"
FROM "Floor" AS f
WHERE lower(regexp_replace(t."section", '^\s+|\s+$', '', 'g')) = f."nameKey";
ALTER TABLE "RestaurantTable" ADD CONSTRAINT "RestaurantTable_section_fkey"
FOREIGN KEY ("section") REFERENCES "Floor"("name") ON DELETE RESTRICT ON UPDATE CASCADE;
