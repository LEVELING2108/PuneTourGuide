/**
 * Places as the admin console reads and changes them (A5a). Every change saves its audit entry in
 * the same transaction: if the entry can't be written, the place doesn't change.
 */
import type { PlaceReportKind, PlaceStatus, Prisma } from '@prisma/client';
import { conflict } from '../../lib/errors';
import { prisma } from '../../lib/prisma';
import type { AuditEntry } from './admin.repository';

const LIST_SELECT = {
  id: true,
  name: true,
  name_mr: true,
  category: true,
  kind: true,
  area: true,
  status: true,
  curated: true,
  hours: true,
  opensAt: true,
  closesAt: true,
  updatedAt: true,
  adminEditedAt: true,
} satisfies Prisma.PlaceSelect;

export type AdminPlaceListRow = Prisma.PlaceGetPayload<{ select: typeof LIST_SELECT }>;

const missingMarathi: Prisma.PlaceWhereInput = { OR: [{ name_mr: null }, { name_mr: '' }] };

export const adminPlacesRepo = {
  list: (where: Prisma.PlaceWhereInput, take: number, skip: number) =>
    prisma.place.findMany({ where, select: LIST_SELECT, orderBy: [{ name: 'asc' }, { id: 'asc' }], take, skip }),

  count: (where: Prisma.PlaceWhereInput) => prisma.place.count({ where }),

  /** The numbers at the top of the Places page. */
  async totals() {
    const [published, drafts, hidden, sideQuests, noMarathi, openReports] = await Promise.all([
      prisma.place.count({ where: { curated: true, status: 'PUBLISHED' } }),
      prisma.place.count({ where: { status: 'DRAFT' } }),
      prisma.place.count({ where: { status: 'HIDDEN' } }),
      prisma.place.count({ where: { curated: false } }),
      prisma.place.count({ where: { curated: true, status: { not: 'HIDDEN' }, ...missingMarathi } }),
      prisma.placeReport.count({ where: { status: 'OPEN' } }),
    ]);
    return { published, drafts, hidden, sideQuests, missingMarathi: noMarathi, openReports };
  },

  missingMarathi,

  /** Stamps collected per place since `since` (counts only, no users). */
  async checkIns(placeIds: number[], since: Date) {
    if (!placeIds.length) return new Map<number, number>();
    const rows = await prisma.stamp.groupBy({ by: ['placeId'], where: { placeId: { in: placeIds }, collectedAt: { gte: since } }, _count: { _all: true } });
    return new Map(rows.map((r) => [r.placeId, r._count._all]));
  },

  /** Open reports per place, for the list's Reports column. */
  async openReportCounts(placeIds: number[]) {
    if (!placeIds.length) return new Map<number, number>();
    const rows = await prisma.placeReport.groupBy({ by: ['placeId'], where: { placeId: { in: placeIds }, status: 'OPEN' }, _count: { _all: true } });
    return new Map(rows.map((r) => [r.placeId, r._count._all]));
  },

  /** Open reports, newest first: one place's, or everyone's (at most 500). Reporters by id only. */
  openReports: (placeId?: number) =>
    prisma.placeReport.findMany({
      where: { status: 'OPEN', ...(placeId ? { placeId } : {}) },
      orderBy: { id: 'desc' },
      take: 500,
      select: { id: true, placeId: true, userId: true, kind: true, note: true, createdAt: true, place: { select: { name: true, status: true } } },
    }),

  /**
   * Closes every open report of one problem on one place, with its audit entry, in one transaction.
   * `thankXp` > 0 gives each reporter that much XP once. Returns how many reports and people.
   */
  resolveReports: (placeId: number, kind: PlaceReportKind, outcome: 'FIXED' | 'DISMISSED', adminId: number, thankXp: number, entry: (counts: { reports: number; people: number }) => AuditEntry) =>
    prisma.$transaction(async (tx) => {
      const open = await tx.placeReport.findMany({ where: { placeId, kind, status: 'OPEN' }, select: { id: true, userId: true } });
      if (!open.length) return { reports: 0, people: 0 };
      const people = [...new Set(open.map((r) => r.userId))];
      const { count } = await tx.placeReport.updateMany({
        where: { id: { in: open.map((r) => r.id) }, status: 'OPEN' },
        data: { status: outcome, resolvedAt: new Date(), resolvedById: adminId, thanked: thankXp > 0 },
      });
      if (count !== open.length) throw conflict('REPORTS_CHANGED', 'Someone else closed some of these reports. Reload and try again.');
      if (thankXp > 0) await tx.user.updateMany({ where: { id: { in: people } }, data: { xp: { increment: thankXp } } });
      const counts = { reports: open.length, people: people.length };
      await tx.auditLog.create({ data: entry(counts) });
      return counts;
    }),

  byId: (id: number) => prisma.place.findUnique({ where: { id } }),

  /** How many people have the place, so an admin knows what hiding it touches. Counts only. */
  async usage(id: number, since: Date) {
    const [checkIns7d, checkIns, saves, planStops] = await Promise.all([
      prisma.stamp.count({ where: { placeId: id, collectedAt: { gte: since } } }),
      prisma.stamp.count({ where: { placeId: id } }),
      prisma.userSavedPlace.count({ where: { placeId: id } }),
      prisma.itineraryStop.count({ where: { placeId: id } }),
    ]);
    return { checkIns7d, checkIns, saves, planStops };
  },

  /** Who changed what, newest first, from the audit log. */
  history: (id: number, take = 30) =>
    prisma.auditLog.findMany({
      where: { targetType: 'place', targetId: String(id) },
      orderBy: { id: 'desc' },
      take,
      select: { id: true, at: true, action: true, meta: true, admin: { select: { id: true, name: true } } },
    }),

  create: (data: Prisma.PlaceUncheckedCreateInput, entry: (id: number) => AuditEntry) =>
    prisma.$transaction(async (tx) => {
      const place = await tx.place.create({ data, select: { id: true } });
      await tx.auditLog.create({ data: entry(place.id) });
      return place.id;
    }),

  /**
   * Saves the change only if nobody else saved the place since `expectedUpdatedAt` was read;
   * otherwise 409 and nothing is written.
   */
  update: (id: number, expectedUpdatedAt: Date, data: Prisma.PlaceUncheckedUpdateManyInput, entry: AuditEntry) =>
    prisma.$transaction(async (tx) => {
      const { count } = await tx.place.updateMany({ where: { id, updatedAt: expectedUpdatedAt }, data });
      if (count !== 1) throw conflict('PLACE_CHANGED', 'Someone else saved this place after you opened it. Reload to see their changes.');
      await tx.auditLog.create({ data: entry });
    }),

  /** Moves a place between draft, published and hidden; false if it wasn't in one of `from` any more. */
  setStatus: (id: number, from: PlaceStatus[], to: PlaceStatus, entry: AuditEntry) =>
    prisma.$transaction(async (tx) => {
      const { count } = await tx.place.updateMany({ where: { id, status: { in: from } }, data: { status: to, adminEditedAt: new Date() } });
      if (count !== 1) return false;
      await tx.auditLog.create({ data: entry });
      return true;
    }),

  /** Deletes a draft (never a published or hidden place: those have visits and saves). */
  discardDraft: (id: number, entry: AuditEntry) =>
    prisma.$transaction(async (tx) => {
      const { count } = await tx.place.deleteMany({ where: { id, status: 'DRAFT' } });
      if (count !== 1) return false;
      await tx.auditLog.create({ data: entry });
      return true;
    }),
};
