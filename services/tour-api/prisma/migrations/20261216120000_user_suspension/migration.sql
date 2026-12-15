-- Suspension from the admin console. All optional, so existing accounts are unaffected.
-- suspendedAt set + suspendedUntil null = until an admin restores it; a past suspendedUntil counts as restored.
ALTER TABLE "User" ADD COLUMN "suspendedAt" TIMESTAMP(3),
ADD COLUMN "suspendedUntil" TIMESTAMP(3),
ADD COLUMN "suspendReason" TEXT;
