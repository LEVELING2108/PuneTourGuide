-- "Report a problem" on a place (A5b). A new table only; nothing existing changes.
CREATE TYPE "PlaceReportKind" AS ENUM ('HOURS', 'FEE', 'CLOSED', 'LOCATION', 'OTHER');
CREATE TYPE "PlaceReportStatus" AS ENUM ('OPEN', 'FIXED', 'DISMISSED');

CREATE TABLE "PlaceReport" (
    "id" SERIAL NOT NULL,
    "placeId" INTEGER NOT NULL,
    "userId" INTEGER NOT NULL,
    "kind" "PlaceReportKind" NOT NULL,
    "note" TEXT,
    "status" "PlaceReportStatus" NOT NULL DEFAULT 'OPEN',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "resolvedAt" TIMESTAMP(3),
    "resolvedById" INTEGER,
    "thanked" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "PlaceReport_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "PlaceReport_status_placeId_idx" ON "PlaceReport"("status", "placeId");
CREATE INDEX "PlaceReport_userId_placeId_kind_idx" ON "PlaceReport"("userId", "placeId", "kind");
CREATE INDEX "PlaceReport_resolvedAt_idx" ON "PlaceReport"("resolvedAt");

-- Deleting a place or an account deletes its reports
ALTER TABLE "PlaceReport" ADD CONSTRAINT "PlaceReport_placeId_fkey" FOREIGN KEY ("placeId") REFERENCES "Place"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "PlaceReport" ADD CONSTRAINT "PlaceReport_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
