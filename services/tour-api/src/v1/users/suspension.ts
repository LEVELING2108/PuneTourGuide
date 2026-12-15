import type { Prisma } from '@prisma/client';

export type SuspensionFields = { suspendedAt: Date | null; suspendedUntil: Date | null };

/** A suspension whose end has passed counts as restored; nothing has to run to lift it. */
export const isSuspended = (u: SuspensionFields, now = new Date()) => !!u.suspendedAt && (!u.suspendedUntil || u.suspendedUntil > now);

/** The same rule as a query. */
export const suspendedWhere = (now = new Date()): Prisma.UserWhereInput => ({
  suspendedAt: { not: null },
  OR: [{ suspendedUntil: null }, { suspendedUntil: { gt: now } }],
});
