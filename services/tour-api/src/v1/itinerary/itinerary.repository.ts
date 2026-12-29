import type { Prisma } from '@prisma/client';
import { prisma } from '../../lib/prisma';

const placeSelect = {
  id: true,
  name: true,
  name_mr: true,
  category: true,
  kind: true,
  area: true,
  latitude: true,
  longitude: true,
  weakSignal: true,
  xp: true,
  visitMinutes: true,
  hours: true,
  opensAt: true,
  closesAt: true,
  nearestHospitalName: true,
  nearestHospitalKm: true,
  catalogueName: true,
} satisfies Prisma.PlaceSelect;

export const dayInclude = {
  stops: { orderBy: [{ order: 'asc' }, { id: 'asc' }], include: { place: { select: placeSelect } } },
} satisfies Prisma.ItineraryDayInclude;

export type DayWithStops = Prisma.ItineraryDayGetPayload<{ include: typeof dayInclude }>;
export type StopWithPlace = DayWithStops['stops'][number];

export const itineraryRepo = {
  days: (userId: number) =>
    prisma.itineraryDay.findMany({ where: { userId }, include: dayInclude, orderBy: [{ day: 'asc' }, { id: 'asc' }] }),

  day: (userId: number, dayId: number) => prisma.itineraryDay.findFirst({ where: { id: dayId, userId }, include: dayInclude }),

  createDay: (data: { userId: number; day: number; label: string; date: Date }) =>
    prisma.itineraryDay.create({ data, include: dayInclude }),

  setDayDate: (id: number, date: Date, label: string) => prisma.itineraryDay.update({ where: { id }, data: { date, label } }),

  stop: (userId: number, stopId: number) =>
    prisma.itineraryStop.findFirst({ where: { id: stopId, itineraryDay: { userId } }, include: { place: { select: placeSelect }, itineraryDay: true } }),

  /** Only a published place can be added to a plan. */
  place: (placeId: number) => prisma.place.findFirst({ where: { id: placeId, status: 'PUBLISHED' } }),

  createStop: (data: Prisma.ItineraryStopUncheckedCreateInput) => prisma.itineraryStop.create({ data }),

  updateStop: (id: number, data: Prisma.ItineraryStopUpdateInput) => prisma.itineraryStop.update({ where: { id }, data }),

  deleteStop: (id: number) => prisma.itineraryStop.delete({ where: { id } }),

  route: (routeId: number) =>
    prisma.route.findUnique({ where: { id: routeId }, include: { stops: { where: { place: { status: 'PUBLISHED' } }, orderBy: { order: 'asc' }, include: { place: true } } } }),

  routes: () =>
    prisma.route.findMany({
      orderBy: { sort: 'asc' },
      // A hidden place drops out of the ready-made routes
      include: { stops: { where: { place: { status: 'PUBLISHED' } }, orderBy: { order: 'asc' }, include: { place: { select: { id: true, name: true, name_mr: true, nearestHospitalKm: true, weakSignal: true, latitude: true, longitude: true } } } } },
    }),

  /**
   * Tick / untick a stop. Ticking awards the place's XP once and collects a stamp
   * (unique per user + place, so re-ticking never double-awards).
   */
  async setDone(userId: number, stopId: number, done: boolean, placeId: number | null, xp: number) {
    return prisma.$transaction(async (tx) => {
      let stampCollected = false;
      let xpAwarded = 0;
      if (done && placeId) {
        const { count } = await tx.stamp.createMany({ data: [{ userId, placeId }], skipDuplicates: true });
        if (count === 1) {
          await tx.user.update({ where: { id: userId }, data: { xp: { increment: xp } } });
          stampCollected = true;
          xpAwarded = xp;
        }
      }
      // doneAt / xpAwarded let trip mode count what a run achieved. XP is never taken back on
      // un-tick, so the stop keeps what it once earned.
      await tx.itineraryStop.update({
        where: { id: stopId },
        data: { done, doneAt: done ? new Date() : null, ...(xpAwarded ? { xpAwarded } : {}) },
      });
      const user = await tx.user.findUniqueOrThrow({ where: { id: userId }, select: { xp: true } });
      return { stampCollected, xpAwarded, totalXp: user.xp };
    });
  },

  // ── Trip mode (DayRun) ────────────────────────────────────────────
  running: (userId: number) => prisma.dayRun.findFirst({ where: { userId, endedAt: null } }),

  run: (userId: number, runId: number) => prisma.dayRun.findFirst({ where: { id: runId, userId } }),

  /** Null when another device started a run at the same moment (one running run per user). */
  async createRun(userId: number, dayId: number, dayNumber: number) {
    try {
      return await prisma.dayRun.create({ data: { userId, dayId, dayNumber } });
    } catch (err) {
      if ((err as { code?: string }).code === 'P2002') return null;
      throw err;
    }
  },

  setSkipped: (runId: number, skipped: number[]) => prisma.dayRun.update({ where: { id: runId }, data: { skipped } }),

  /** Ends the run only if it is still running (so two ends never overwrite each other's summary). */
  endRun: (
    runId: number,
    data: { endedAt: Date; endReason: string; placesVisited: number; xpEarned: number; km: number; visits: Prisma.InputJsonValue }
  ) => prisma.dayRun.updateMany({ where: { id: runId, endedAt: null }, data }),

  runById: (runId: number) => prisma.dayRun.findUniqueOrThrow({ where: { id: runId } }),

  /** Stops the user ticked during a run (any day, in case one was moved), in the order they were done. */
  doneDuring: (userId: number, from: Date, to: Date) =>
    prisma.itineraryStop.findMany({
      where: { itineraryDay: { userId }, done: true, doneAt: { gte: from, lte: to } },
      orderBy: { doneAt: 'asc' },
      select: {
        id: true,
        name: true,
        name_mr: true,
        doneAt: true,
        xpAwarded: true,
        placeId: true,
        place: { select: { name: true, name_mr: true, category: true, area: true, latitude: true, longitude: true, catalogueName: true } },
      },
    }),

  /**
   * Trip history: ended trips that visited at least one place, newest first. Keyset paging after
   * (startedAt, id) of the last trip shown, so removing a trip never breaks the next page.
   */
  history: (userId: number, take: number, after?: { startedAt: Date; id: number }) =>
    prisma.dayRun.findMany({
      where: {
        userId,
        endedAt: { not: null },
        placesVisited: { gt: 0 },
        ...(after
          ? { OR: [{ startedAt: { lt: after.startedAt } }, { startedAt: after.startedAt, id: { lt: after.id } }] }
          : {}),
      },
      orderBy: [{ startedAt: 'desc' }, { id: 'desc' }],
      take,
    }),

  /** Removes an ended trip from history (the plan, XP and stamps stay). Returns how many rows went. */
  deleteEndedRun: (userId: number, runId: number) => prisma.dayRun.deleteMany({ where: { id: runId, userId, endedAt: { not: null } } }),

  reorder: (stops: { id: number; order: number; time?: string }[]) =>
    prisma.$transaction(stops.map((s) => prisma.itineraryStop.update({ where: { id: s.id }, data: { order: s.order, ...(s.time ? { time: s.time } : {}) } }))),
};
