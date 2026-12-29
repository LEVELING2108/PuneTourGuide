import type { DayRun, Prisma } from '@prisma/client';
import { badRequest, conflict, notFound } from '../../lib/errors';
import { haversineKm } from '../../lib/geo';
import { itineraryRepo } from './itinerary.repository';
import { itineraryService } from './itinerary.service';
import { puneToday } from './time';

/**
 * Trip mode: "Start Day N" (TECH_DESIGN §9.14). A DayRun records when a day was started and
 * finished and which stops were skipped; visiting reuses the normal tick (XP, stamps). The next
 * stop is always worked out from the current plan, so editing the plan mid-trip is safe.
 */

const MAX_RUN_MS = 14 * 3600_000;
const DAY_ROLLS_AT_H = 4; // a trip day runs until 4 AM Pune time

/** Pune calendar day a moment belongs to, counting the small hours as the evening before. */
const tripDay = (t: Date) => puneToday(new Date(t.getTime() - DAY_ROLLS_AT_H * 3600_000)).getTime();

/** A forgotten run ends itself: after 14 hours, or once the trip day has rolled over. */
export const isStale = (startedAt: Date, now = new Date()) =>
  now.getTime() - startedAt.getTime() > MAX_RUN_MS || tripDay(now) !== tripDay(startedAt);

export type EndReason = 'user' | 'complete' | 'replaced' | 'auto';

/** One place visited on a trip, as frozen in DayRun.visits. */
export type Visit = {
  placeId: number | null;
  name: string;
  nameMr: string | null;
  category: string | null;
  area: string | null;
  at: string;
  xp: number;
  /** Null on trips that ended before this was kept. */
  catalogueName: string | null;
};

const HISTORY_PAGE = 20;

/** Reads DayRun.visits defensively (it is JSON, so never trust its shape blindly). */
export function visitsOf(r: DayRun): Visit[] {
  if (!Array.isArray(r.visits)) return [];
  return r.visits.flatMap((v) => {
    if (!v || typeof v !== 'object' || Array.isArray(v)) return [];
    const o = v as Record<string, unknown>;
    if (typeof o.name !== 'string' || typeof o.at !== 'string') return [];
    const str = (x: unknown) => (typeof x === 'string' ? x : null);
    return [
      {
        placeId: typeof o.placeId === 'number' ? o.placeId : null,
        name: o.name,
        nameMr: str(o.nameMr),
        category: str(o.category),
        area: str(o.area),
        at: o.at,
        xp: typeof o.xp === 'number' ? o.xp : 0,
        catalogueName: str(o.catalogueName),
      },
    ];
  });
}

/** A past trip for the history screens: the run's summary plus the places it visited. */
export const toTripDto = (r: DayRun) => ({ ...toRunDto(r), visits: visitsOf(r) });

/** Paging cursor: "<startedAt ms>.<id>" of the last trip on the previous page. */
const cursorOf = (r: DayRun) => `${r.startedAt.getTime()}.${r.id}`;
export const CURSOR = /^\d{1,15}\.\d{1,10}$/;
function parseCursor(c?: string) {
  if (!c) return undefined;
  const [ms, id] = c.split('.').map(Number);
  return { startedAt: new Date(ms), id };
}

export function toRunDto(r: DayRun) {
  return {
    id: r.id,
    dayId: r.dayId,
    dayNumber: r.dayNumber,
    startedAt: r.startedAt.toISOString(),
    endedAt: r.endedAt?.toISOString() ?? null,
    endReason: r.endReason,
    skipped: r.skipped,
    summary: r.endedAt
      ? {
          placesVisited: r.placesVisited ?? 0,
          xpEarned: r.xpEarned ?? 0,
          km: r.km ?? 0,
          minutes: Math.max(0, Math.round((r.endedAt.getTime() - r.startedAt.getTime()) / 60_000)),
        }
      : null,
  };
}

async function finish(userId: number, run: DayRun, reason: EndReason, now = new Date()): Promise<DayRun> {
  // An auto-ended run closes when it went stale, not when someone next opened the app
  const endedAt = reason === 'auto' ? new Date(Math.min(now.getTime(), run.startedAt.getTime() + MAX_RUN_MS)) : now;
  const done = await itineraryRepo.doneDuring(userId, run.startedAt, endedAt);
  const pts = done.flatMap((s) => (s.place?.latitude != null && s.place.longitude != null ? [{ lat: s.place.latitude, lng: s.place.longitude }] : []));
  let km = 0;
  for (let i = 1; i < pts.length; i++) km += haversineKm(pts[i - 1], pts[i]);
  // Frozen now, so the history keeps these places even if the plan changes later
  const visits: Visit[] = done.map((s) => ({
    placeId: s.placeId,
    name: s.place?.name ?? s.name,
    nameMr: s.place?.name_mr ?? s.name_mr,
    category: s.place?.category ?? null,
    area: s.place?.area ?? null,
    at: (s.doneAt ?? endedAt).toISOString(),
    xp: s.xpAwarded,
    catalogueName: s.place?.catalogueName ?? null,
  }));
  await itineraryRepo.endRun(run.id, {
    endedAt,
    endReason: reason,
    placesVisited: done.length,
    xpEarned: done.reduce((n, s) => n + s.xpAwarded, 0),
    km: Math.round(km * 10) / 10,
    visits: visits as unknown as Prisma.InputJsonValue,
  });
  return itineraryRepo.runById(run.id);
}

/** The running run, after ending it if it went stale. */
async function running(userId: number) {
  const run = await itineraryRepo.running(userId);
  if (run && isStale(run.startedAt)) {
    await finish(userId, run, 'auto');
    return null;
  }
  return run;
}

async function owned(userId: number, runId: number) {
  const run = await itineraryRepo.run(userId, runId);
  if (!run) throw notFound('RUN_NOT_FOUND', 'That trip was not found');
  return run;
}

export const runService = {
  async current(userId: number) {
    const run = await running(userId);
    return run ? toRunDto(run) : null;
  },

  /** Start a day, or carry on with it if it is already running. Starting another day ends the old one. */
  async start(userId: number, dayId: number) {
    const day = await itineraryService.targetDay(userId, dayId);
    if (!day.stops.length) throw badRequest('DAY_EMPTY', `Add places to Day ${day.day} before starting it`, { day: day.day });
    const now = await running(userId);
    if (now?.dayId === day.id) return toRunDto(now);
    if (now) await finish(userId, now, 'replaced');
    // Another device may have started one at the same moment: carry on with that one
    const run = (await itineraryRepo.createRun(userId, day.id, day.day)) ?? (await itineraryRepo.running(userId));
    if (!run) throw conflict('RUN_BUSY', 'Could not start the day. Try again.');
    return toRunDto(run);
  },

  /** Skip a stop for this trip, or bring it back. Safe to repeat (the app queues it when offline). */
  async skip(userId: number, runId: number, stopId: number, skipped: boolean) {
    const run = await owned(userId, runId);
    if (run.endedAt) throw conflict('RUN_ENDED', 'This trip has already ended');
    if (!(await itineraryRepo.stop(userId, stopId))) throw notFound('STOP_NOT_FOUND', 'Stop not found');
    const set = new Set(run.skipped);
    if (skipped) set.add(stopId);
    else set.delete(stopId);
    return toRunDto(await itineraryRepo.setSkipped(run.id, [...set]));
  },

  /** Trip history, newest first, a page at a time. A forgotten trip is ended first so it shows up. */
  async history(userId: number, cursor?: string) {
    await running(userId);
    const runs = await itineraryRepo.history(userId, HISTORY_PAGE + 1, parseCursor(cursor));
    const page = runs.slice(0, HISTORY_PAGE);
    return { trips: page.map(toTripDto), nextCursor: runs.length > HISTORY_PAGE ? cursorOf(page[page.length - 1]) : null };
  },

  /** One past trip with its places. A trip still running is not history yet. */
  async trip(userId: number, runId: number) {
    const run = await owned(userId, runId);
    if (!run.endedAt) throw notFound('RUN_NOT_FOUND', 'That trip was not found');
    return toTripDto(run);
  },

  /** Remove a past trip from history. The plan, XP and stamps are not touched. */
  async remove(userId: number, runId: number) {
    const run = await owned(userId, runId);
    if (!run.endedAt) throw conflict('RUN_RUNNING', 'End this trip before removing it');
    await itineraryRepo.deleteEndedRun(userId, runId);
    return { removed: true };
  },

  /** End the trip and return its summary. Ending an ended trip returns the same summary. */
  async end(userId: number, runId: number, reason: 'user' | 'complete') {
    const run = await owned(userId, runId);
    return toRunDto(run.endedAt ? run : await finish(userId, run, reason));
  },
};
