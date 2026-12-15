import type { AdminRole, Prisma } from '@prisma/client';
import { prisma } from '../../lib/prisma';

/** The admin console's own tables. Nothing here reads app users' data. */
export const adminUsersRepo = {
  byId: (id: number) => prisma.adminUser.findUnique({ where: { id } }),
  byEmail: (email: string) => prisma.adminUser.findUnique({ where: { email: email.toLowerCase() } }),
  bySetupHash: (setupTokenHash: string) => prisma.adminUser.findUnique({ where: { setupTokenHash } }),
  countOwners: () => prisma.adminUser.count({ where: { role: 'OWNER', disabledAt: null } }),

  create: (data: { email: string; name: string; role: AdminRole; setupTokenHash: string; setupExpiresAt: Date; invitedById?: number }) =>
    prisma.adminUser.create({ data: { ...data, email: data.email.toLowerCase() } }),

  /** A new setup link: the old password and 2-step code stop working until it is used. */
  resetSetup: (id: number, setupTokenHash: string, setupExpiresAt: Date) =>
    prisma.adminUser.update({
      where: { id },
      data: { setupTokenHash, setupExpiresAt, passwordHash: null, totpSecretEnc: null, totpEnabled: false, totpLastStep: 0 },
    }),

  /** Saves the secret unless one is there already (the link opened twice at once); returns the one that counts. */
  setPendingTotp: async (id: number, totpSecretEnc: string) => {
    await prisma.adminUser.updateMany({ where: { id, totpSecretEnc: null }, data: { totpSecretEnc } });
    return (await prisma.adminUser.findUniqueOrThrow({ where: { id }, select: { totpSecretEnc: true } })).totpSecretEnc!;
  },

  /** Finishes setup once: false if the link was already used (double submit). */
  completeSetup: async (id: number, setupTokenHash: string, passwordHash: string, totpLastStep: number) =>
    (
      await prisma.adminUser.updateMany({
        where: { id, setupTokenHash },
        data: { passwordHash, totpEnabled: true, totpLastStep, setupTokenHash: null, setupExpiresAt: null, lastSeenAt: new Date() },
      })
    ).count === 1,

  /** Records a used code; false if another request used this step (or a later one) first. */
  useTotpStep: async (id: number, step: number) =>
    (await prisma.adminUser.updateMany({ where: { id, totpLastStep: { lt: step } }, data: { totpLastStep: step, lastSeenAt: new Date() } })).count === 1,
};

export const adminSessionsRepo = {
  create: (adminId: number, tokenHash: string, expiresAt: Date) => prisma.adminSession.create({ data: { adminId, tokenHash, expiresAt } }),
  byHash: (tokenHash: string) => prisma.adminSession.findUnique({ where: { tokenHash } }),
  /** Revoke once; false if it was already used, so a stolen copy can't be refreshed in parallel. */
  revoke: async (id: string) => (await prisma.adminSession.updateMany({ where: { id, revokedAt: null }, data: { revokedAt: new Date() } })).count === 1,
  revokeAll: (adminId: number) => prisma.adminSession.updateMany({ where: { adminId, revokedAt: null }, data: { revokedAt: new Date() } }),
};

export type AuditEntry = {
  adminId: number;
  action: string;
  targetType: string;
  targetId?: string | null;
  field?: string | null;
  reason?: string | null;
  ip?: string | null;
  userAgent?: string | null;
  meta?: Prisma.InputJsonValue;
};

/** Append-only: the database refuses updates and deletes on this table. */
export const auditRepo = {
  add: (e: AuditEntry) => prisma.auditLog.create({ data: e }),
};
