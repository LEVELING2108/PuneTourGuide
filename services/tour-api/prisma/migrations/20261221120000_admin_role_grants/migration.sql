-- What each admin role may do, editable by the Owner (A6a). Starts with the permissions in use until now.
CREATE TABLE "AdminRoleGrant" (
    "role" "AdminRole" NOT NULL,
    "permissions" TEXT[],
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "updatedById" INTEGER,

    CONSTRAINT "AdminRoleGrant_pkey" PRIMARY KEY ("role")
);

INSERT INTO "AdminRoleGrant" ("role", "permissions", "updatedAt") VALUES
  ('ADMIN', ARRAY['dashboards.view', 'users.view', 'users.reveal', 'users.suspend', 'users.export', 'places.edit', 'places.manage', 'jobs.run'], CURRENT_TIMESTAMP),
  ('SUPPORT', ARRAY['dashboards.view', 'users.view', 'users.reveal', 'places.edit'], CURRENT_TIMESTAMP),
  ('VIEWER', ARRAY['dashboards.view'], CURRENT_TIMESTAMP);
