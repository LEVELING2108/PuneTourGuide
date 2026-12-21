import type { Prisma } from '@prisma/client';
import { prisma } from '../../lib/prisma';

/**
 * Reads for the bell and the search box (A6b). Names, times and counts only: no positions,
 * contacts, notes or medical details.
 */
export const inboxRepo = {
  seenAt: async (adminId: number) => (await prisma.adminUser.findUnique({ where: { id: adminId }, select: { notificationsSeenAt: true } }))?.notificationsSeenAt ?? null,
  markSeen: (adminId: number, at: Date) => prisma.adminUser.update({ where: { id: adminId }, data: { notificationsSeenAt: at }, select: { id: true } }),

  /** SOS alerts started or marked safe since `since`, newest first. */
  sos: (since: Date, take = 20) =>
    prisma.sosEvent.findMany({
      where: { OR: [{ startedAt: { gte: since } }, { cancelledAt: { gte: since } }] },
      orderBy: { startedAt: 'desc' },
      take,
      select: { id: true, startedAt: true, cancelledAt: true, contactsAlerted: true, user: { select: { name: true } } },
    }),

  /** Texts that failed since `since`, per kind, with the latest failure. */
  failedTexts: (since: Date) =>
    prisma.smsMessage.groupBy({ by: ['kind'], where: { status: 'failed', createdAt: { gte: since } }, _count: { _all: true }, _max: { createdAt: true } }),

  /** Job runs that failed or only partly worked since `since`. */
  badJobs: (since: Date, take = 10) =>
    prisma.jobRun.findMany({
      where: { status: { in: ['FAILED', 'PARTIAL'] }, startedAt: { gte: since } },
      orderBy: { startedAt: 'desc' },
      take,
      select: { id: true, job: true, startedAt: true, status: true, rows: true, note: true },
    }),

  /** Open reports per place and problem, with the newest one and how many people sent them. */
  openReports: async (take = 20) => {
    const rows = await prisma.placeReport.findMany({
      where: { status: 'OPEN' },
      orderBy: { id: 'desc' },
      take: 500,
      select: { placeId: true, userId: true, kind: true, createdAt: true, place: { select: { name: true } } },
    });
    const groups = new Map<string, { placeId: number; place: string; kind: string; count: number; people: Set<number>; lastAt: Date }>();
    for (const r of rows) {
      const key = `${r.placeId}:${r.kind}`;
      const g = groups.get(key) ?? { placeId: r.placeId, place: r.place.name, kind: r.kind, count: 0, people: new Set<number>(), lastAt: r.createdAt };
      g.count += 1;
      g.people.add(r.userId);
      if (r.createdAt > g.lastAt) g.lastAt = r.createdAt;
      groups.set(key, g);
    }
    return [...groups.values()].sort((a, b) => b.lastAt.getTime() - a.lastAt.getTime()).slice(0, take);
  },

  placesMissingMarathi: () => prisma.place.count({ where: { OR: [{ name_mr: null }, { name_mr: '' }] } }),

  // ── Search ──────────────────────────────────────────────────
  users: (where: Prisma.UserWhereInput, take: number) =>
    prisma.user.findMany({ where, orderBy: { id: 'desc' }, take, select: { id: true, name: true, email: true, phone: true, createdAt: true } }),

  places: (q: string, take: number) =>
    prisma.place.findMany({
      where: {
        OR: [
          { name: { contains: q, mode: 'insensitive' } },
          { name_mr: { contains: q, mode: 'insensitive' } },
          ...(/^\d{1,9}$/.test(q) ? [{ id: Number(q) }] : []),
        ],
      },
      orderBy: [{ curated: 'desc' }, { name: 'asc' }],
      take,
      select: { id: true, name: true, name_mr: true, area: true, status: true },
    }),

  audit: (q: string, actions: string[], take: number) =>
    prisma.auditLog.findMany({
      where: {
        OR: [
          { admin: { name: { contains: q, mode: 'insensitive' } } },
          { action: { contains: q.toLowerCase() } },
          ...(actions.length ? [{ action: { in: actions } }] : []),
          { targetId: q },
          { reason: { contains: q, mode: 'insensitive' } },
        ],
      },
      orderBy: { id: 'desc' },
      take,
      select: { id: true, at: true, action: true, targetType: true, targetId: true, admin: { select: { name: true } } },
    }),
};
