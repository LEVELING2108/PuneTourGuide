-- The admin bell: when this admin last marked everything read (A6b)
ALTER TABLE "AdminUser" ADD COLUMN "notificationsSeenAt" TIMESTAMP(3);
