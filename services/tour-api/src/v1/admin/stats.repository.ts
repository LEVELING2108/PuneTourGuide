/**
 * Read-only queries for the admin console. Rules (ADMIN.md §2):
 * - never select positions (SosEvent.lat/lng), emergency contacts' details or medical fields;
 * - user lists carry only what the screen shows; contact details are masked by the service.
 */
import type { Prisma } from '@prisma/client';
import { prisma } from '../../lib/prisma';

export type Range = { from: Date; to: Date };
const inRange = (r: Range) => ({ gte: r.from, lt: r.to });

export const statsRepo = {
  // ── Counts over a time range ──────────────────────────────────
  signups: (r: Range) => prisma.user.count({ where: { createdAt: inRange(r) } }),
  tripsStarted: (r: Range) => prisma.dayRun.count({ where: { startedAt: inRange(r) } }),
  tripsFinished: (r: Range) => prisma.dayRun.count({ where: { endedAt: inRange(r) } }),
  checkIns: (r: Range) => prisma.stamp.count({ where: { collectedAt: inRange(r) } }),
  spotVisits: (r: Range) => prisma.spotVisit.count({ where: { visitedAt: inRange(r) } }),
  sosAlerts: (r: Range) => prisma.sosEvent.count({ where: { startedAt: inRange(r) } }),
  sosMarkedSafe: (r: Range) => prisma.sosEvent.count({ where: { startedAt: inRange(r), cancelledAt: { not: null } } }),
  tripShares: (r: Range) => prisma.tripShare.count({ where: { startedAt: inRange(r) } }),
  smsByStatus: (r: Range) =>
    prisma.smsMessage.groupBy({ by: ['kind', 'status'], where: { createdAt: inRange(r) }, _count: { _all: true } }),

  /** People with a session issued or refreshed in the range (every app open refreshes). */
  activeUsers: async (r: Range) => {
    const rows = await prisma.$queryRaw<{ n: bigint }[]>`
      SELECT COUNT(DISTINCT "userId") AS n FROM "RefreshToken" WHERE "createdAt" >= ${r.from} AND "createdAt" < ${r.to}`;
    return Number(rows[0]?.n ?? 0);
  },

  /** Places with the most stamps in the range. */
  topPlaces: async (r: Range, take = 6) => {
    const rows = await prisma.stamp.groupBy({
      by: ['placeId'],
      where: { collectedAt: inRange(r) },
      _count: { _all: true },
      orderBy: { _count: { placeId: 'desc' } },
      take,
    });
    const places = await prisma.place.findMany({ where: { id: { in: rows.map((x) => x.placeId) } }, select: { id: true, name: true } });
    const names = new Map(places.map((p) => [p.id, p.name]));
    return rows.map((x) => ({ placeId: x.placeId, name: names.get(x.placeId) ?? `Place ${x.placeId}`, checkIns: x._count._all }));
  },

  // ── Totals ────────────────────────────────────────────────────
  totals: async () => {
    const [users, withPassword, withPhone, withGoogle, waitlist, plannedStops, savedPlaces, placesMissingMarathi] = await Promise.all([
      prisma.user.count(),
      prisma.user.count({ where: { password: { not: null } } }),
      prisma.user.count({ where: { phone: { not: null } } }),
      prisma.user.count({ where: { googleId: { not: null } } }),
      prisma.waitlistEntry.count({ where: { notifiedAt: null } }),
      prisma.itineraryStop.count(),
      prisma.userSavedPlace.count(),
      prisma.place.count({ where: { OR: [{ name_mr: null }, { name_mr: '' }] } }),
    ]);
    return { users, signIn: { email: withPassword, phone: withPhone, google: withGoogle }, waitlist, plannedStops, savedPlaces, placesMissingMarathi };
  },

  languages: () => prisma.user.groupBy({ by: ['language'], _count: { _all: true }, orderBy: { _count: { language: 'desc' } } }),
  themes: () => prisma.user.groupBy({ by: ['theme'], _count: { _all: true } }),

  dailyStats: (from: Date) => prisma.dailyStat.findMany({ where: { day: { gte: from } }, orderBy: { day: 'asc' } }),
  dailyStatDays: (from: Date) => prisma.dailyStat.findMany({ where: { day: { gte: from } }, select: { day: true } }),
  upsertDailyStat: (day: Date, data: Omit<Prisma.DailyStatCreateInput, 'day' | 'computedAt'>) =>
    prisma.dailyStat.upsert({ where: { day }, create: { day, ...data }, update: data }),
};

/** Only what the users table and the profile header show. */
const userListSelect = {
  id: true,
  name: true,
  email: true,
  phone: true,
  password: true,
  googleId: true,
  language: true,
  theme: true,
  xp: true,
  createdAt: true,
  suspendedAt: true,
  suspendedUntil: true,
} satisfies Prisma.UserSelect;

/** The CSV's columns and nothing else: no email, phone or sign-in fields are even read. */
const exportSelect = {
  id: true,
  name: true,
  createdAt: true,
  language: true,
  theme: true,
  xp: true,
  suspendedAt: true,
  suspendedUntil: true,
  _count: { select: { dayRuns: true, contacts: true } },
} satisfies Prisma.UserSelect;

export type UserListRow = Prisma.UserGetPayload<{ select: typeof userListSelect }>;

export const adminUsersDataRepo = {
  list: (where: Prisma.UserWhereInput, take: number, cursor?: number) =>
    prisma.user.findMany({
      where: cursor ? { AND: [where, { id: { lt: cursor } }] } : where,
      select: userListSelect,
      orderBy: { id: 'desc' },
      take,
    }),
  count: (where: Prisma.UserWhereInput) => prisma.user.count({ where }),
  byId: (id: number) => prisma.user.findUnique({ where: { id }, select: { ...userListSelect, suspendReason: true } }),
  exportPage: (where: Prisma.UserWhereInput, take: number, cursor?: number) =>
    prisma.user.findMany({ where: cursor ? { AND: [where, { id: { lt: cursor } }] } : where, select: exportSelect, orderBy: { id: 'desc' }, take }),

  /** Newest session per user: when they last opened the app signed in. */
  lastActive: async (userIds: number[]) => {
    if (!userIds.length) return new Map<number, Date>();
    const rows = await prisma.refreshToken.groupBy({ by: ['userId'], where: { userId: { in: userIds } }, _max: { createdAt: true } });
    return new Map(rows.filter((r) => r._max.createdAt).map((r) => [r.userId, r._max.createdAt as Date]));
  },

  /** Counts for the profile; never the contacts or medical details themselves. */
  activity: async (userId: number) => {
    const now = new Date();
    const [planDays, plannedStops, savedPlaces, stamps, spotVisits, trips, sosAlerts, tripShares, emergencyContactCount, activeSessions] = await Promise.all([
      prisma.itineraryDay.count({ where: { userId } }),
      prisma.itineraryStop.count({ where: { itineraryDay: { userId } } }),
      prisma.userSavedPlace.count({ where: { userId } }),
      prisma.stamp.count({ where: { userId } }),
      prisma.spotVisit.count({ where: { userId } }),
      prisma.dayRun.count({ where: { userId } }),
      prisma.sosEvent.count({ where: { userId } }),
      prisma.tripShare.count({ where: { userId } }),
      prisma.emergencyContact.count({ where: { userId } }),
      prisma.refreshToken.count({ where: { userId, revokedAt: null, expiresAt: { gt: now } } }),
    ]);
    return { planDays, plannedStops, savedPlaces, stamps, spotVisits, trips, sosAlerts, tripShares, emergencyContactCount, activeSessions };
  },

  recentTrips: (userId: number, take = 5) =>
    prisma.dayRun.findMany({
      where: { userId },
      orderBy: { startedAt: 'desc' },
      take,
      select: { id: true, dayNumber: true, startedAt: true, endedAt: true, endReason: true, placesVisited: true, xpEarned: true, km: true },
    }),
};

/** SOS events and live shares: times, outcomes and counts. Positions are never selected. */
const sosSelect = {
  id: true,
  userId: true,
  startedAt: true,
  cancelledAt: true,
  contactsAlerted: true,
  user: { select: { name: true } },
} satisfies Prisma.SosEventSelect;

const shareSelect = {
  id: true,
  userId: true,
  startedAt: true,
  endedAt: true,
  contactsNotified: true,
  smsLogIds: true,
  user: { select: { name: true } },
} satisfies Prisma.TripShareSelect;

export const safetyRepo = {
  recentSos: (since: Date, take = 20) => prisma.sosEvent.findMany({ where: { startedAt: { gte: since } }, orderBy: { startedAt: 'desc' }, take, select: sosSelect }),
  sosById: (id: number) => prisma.sosEvent.findUnique({ where: { id }, select: sosSelect }),
  recentShares: (since: Date, take = 20) => prisma.tripShare.findMany({ where: { startedAt: { gte: since } }, orderBy: { startedAt: 'desc' }, take, select: shareSelect }),
  shareById: (id: number) => prisma.tripShare.findUnique({ where: { id }, select: shareSelect }),
  activeShares: () => prisma.tripShare.count({ where: { endedAt: null, startedAt: { gte: new Date(Date.now() - 24 * 3600_000) } } }),

  /** Delivery states of texts, by status only (never the masked numbers). */
  smsStatusForUser: (userId: number | null, kinds: string[], from: Date, to: Date) =>
    userId === null
      ? Promise.resolve([])
      : prisma.smsMessage.groupBy({ by: ['kind', 'status'], where: { userId, kind: { in: kinds }, createdAt: { gte: from, lt: to } }, _count: { _all: true } }),
  smsStatusByIds: (ids: number[]) =>
    ids.length ? prisma.smsMessage.groupBy({ by: ['status'], where: { id: { in: ids } }, _count: { _all: true } }) : Promise.resolve([]),
};

export const auditReadRepo = {
  list: (where: Prisma.AuditLogWhereInput, take: number, cursor?: number) =>
    prisma.auditLog.findMany({
      where: cursor ? { AND: [where, { id: { lt: cursor } }] } : where,
      orderBy: { id: 'desc' },
      take,
      include: { admin: { select: { id: true, name: true, role: true } } },
    }),
  byId: (id: number) => prisma.auditLog.findUnique({ where: { id }, include: { admin: { select: { id: true, name: true, role: true } } } }),
  admins: () => prisma.adminUser.findMany({ orderBy: { id: 'asc' }, select: { id: true, name: true, role: true, disabledAt: true, lastSeenAt: true } }),
};

export const systemRepo = {
  pingDb: async () => {
    await prisma.$queryRaw`SELECT 1`;
  },
};
