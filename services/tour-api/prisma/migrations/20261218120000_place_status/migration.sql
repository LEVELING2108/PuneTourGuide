-- Places managed from the admin console (A5a). Every existing place stays published.
CREATE TYPE "PlaceStatus" AS ENUM ('DRAFT', 'PUBLISHED', 'HIDDEN');

ALTER TABLE "Place" ADD COLUMN "status" "PlaceStatus" NOT NULL DEFAULT 'PUBLISHED',
ADD COLUMN "adminEditedAt" TIMESTAMP(3),
ADD COLUMN "catalogueName" TEXT;

-- The seed matched curated places by name until now: remember that name, so renaming a place
-- in the admin console doesn't make the next seed add it again.
UPDATE "Place" SET "catalogueName" = "name" WHERE "curated" = true;

CREATE INDEX "Place_status_idx" ON "Place"("status");
CREATE INDEX "Place_catalogueName_idx" ON "Place"("catalogueName");
