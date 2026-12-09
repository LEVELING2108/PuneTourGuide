import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { prisma } from '../src/lib/prisma';
import { seedCatalogue } from '../src/seed/run';
import { invalidateCache } from '../src/services/cacheService';
import { isStale } from '../src/v1/itinerary/run.service';
import { api, auth, resetUsers, signUp } from './helpers';

const placeId = async (name: string) => (await prisma.place.findFirstOrThrow({ where: { name } })).id;

/** A user with Shaniwar Wada and Lal Mahal on Day 1. */
async function planned() {
  const u = await signUp();
  const days = (await api().get('/api/v1/itinerary').set(auth(u.token))).body.data;
  const [day1, day2] = days;
  const stops = [];
  for (const name of ['Shaniwar Wada', 'Lal Mahal']) {
    const res = await api().post('/api/v1/itinerary/stops').set(auth(u.token)).send({ placeId: await placeId(name), dayId: day1.id });
    stops.push(res.body.data.stop);
  }
  return { u, day1, day2, stops };
}

describe('trip mode (Start Day N)', () => {
  beforeAll(async () => {
    await seedCatalogue();
    await invalidateCache('tour:*');
  });
  beforeEach(resetUsers);

  it('needs a login and a day with places', async () => {
    expect((await api().get('/api/v1/itinerary/run')).status).toBe(401);
    const { u, day2 } = await planned();
    const res = await api().post(`/api/v1/itinerary/days/${day2.id}/start`).set(auth(u.token));
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('DAY_EMPTY');
    expect(res.body.error.details).toEqual({ day: 2 });
  });

  it('starts a day once, survives a reload, and only one day runs at a time', async () => {
    const { u, day1, day2 } = await planned();
    expect((await api().get('/api/v1/itinerary/run').set(auth(u.token))).body.data).toBeNull();

    const first = await api().post(`/api/v1/itinerary/days/${day1.id}/start`).set(auth(u.token));
    expect(first.status).toBe(200);
    expect(first.body.data).toMatchObject({ dayId: day1.id, dayNumber: 1, endedAt: null, skipped: [], summary: null });
    // Starting again (second tap, second device) carries on with the same run
    const again = await api().post(`/api/v1/itinerary/days/${day1.id}/start`).set(auth(u.token));
    expect(again.body.data.id).toBe(first.body.data.id);
    expect((await api().get('/api/v1/itinerary/run').set(auth(u.token))).body.data.id).toBe(first.body.data.id);

    // Two taps at the same moment still make one run
    const both = await Promise.all([1, 2].map(() => api().post(`/api/v1/itinerary/days/${day1.id}/start`).set(auth(u.token))));
    expect(new Set(both.map((r) => r.body.data.id))).toEqual(new Set([first.body.data.id]));

    // Starting Day 2 ends Day 1
    await api().post('/api/v1/itinerary/stops').set(auth(u.token)).send({ placeId: await placeId('Aga Khan Palace'), dayId: day2.id });
    const second = await api().post(`/api/v1/itinerary/days/${day2.id}/start`).set(auth(u.token));
    expect(second.body.data.dayNumber).toBe(2);
    const old = await prisma.dayRun.findUniqueOrThrow({ where: { id: first.body.data.id } });
    expect(old.endReason).toBe('replaced');
    expect(await prisma.dayRun.count({ where: { endedAt: null } })).toBe(1);
  });

  it('skips and un-skips stops, and never touches another user’s trip', async () => {
    const { u, day1, stops } = await planned();
    const run = (await api().post(`/api/v1/itinerary/days/${day1.id}/start`).set(auth(u.token))).body.data;
    const skip = (skipped: boolean, token = u.token, stopId = stops[0].id) =>
      api().post(`/api/v1/itinerary/runs/${run.id}/skip`).set(auth(token)).send({ stopId, skipped });

    expect((await skip(true)).body.data.skipped).toEqual([stops[0].id]);
    expect((await skip(true)).body.data.skipped).toEqual([stops[0].id]); // repeating is harmless (offline queue)
    expect((await skip(false)).body.data.skipped).toEqual([]);

    const other = await signUp();
    expect((await skip(true, other.token)).status).toBe(404);
    expect((await api().post(`/api/v1/itinerary/runs/${run.id}/end`).set(auth(other.token))).status).toBe(404);
    expect((await skip(true, u.token, 999999)).status).toBe(404);
    expect((await api().post(`/api/v1/itinerary/runs/${run.id}/skip`).set(auth(u.token)).send({ stopId: 'x' })).status).toBe(400);
  });

  it('ends with a summary of what this trip did, and ending twice is harmless', async () => {
    const { u, day1, stops } = await planned();
    // Ticked before the trip started: not part of the trip
    await api().patch(`/api/v1/itinerary/stops/${stops[1].id}`).set(auth(u.token)).send({ done: true });
    await prisma.itineraryStop.update({ where: { id: stops[1].id }, data: { doneAt: new Date(Date.now() - 60_000) } });

    const run = (await api().post(`/api/v1/itinerary/days/${day1.id}/start`).set(auth(u.token))).body.data;
    const tick = await api().patch(`/api/v1/itinerary/stops/${stops[0].id}`).set(auth(u.token)).send({ done: true });
    expect(tick.body.data.xpAwarded).toBeGreaterThan(0);

    const end = await api().post(`/api/v1/itinerary/runs/${run.id}/end`).set(auth(u.token)).send({ reason: 'complete' });
    expect(end.status).toBe(200);
    expect(end.body.data).toMatchObject({ endReason: 'complete', summary: { placesVisited: 1, xpEarned: tick.body.data.xpAwarded } });
    expect(end.body.data.endedAt).not.toBeNull();
    const twice = await api().post(`/api/v1/itinerary/runs/${run.id}/end`).set(auth(u.token)).send({ reason: 'user' });
    expect(twice.body.data).toEqual(end.body.data);
    expect((await api().get('/api/v1/itinerary/run').set(auth(u.token))).body.data).toBeNull();
    expect((await api().post(`/api/v1/itinerary/runs/${run.id}/skip`).set(auth(u.token)).send({ stopId: stops[0].id })).status).toBe(409);
  });

  it('un-ticking a stop clears when it was done, but keeps the XP it earned', async () => {
    const { u, stops } = await planned();
    await api().patch(`/api/v1/itinerary/stops/${stops[0].id}`).set(auth(u.token)).send({ done: true });
    const ticked = await prisma.itineraryStop.findUniqueOrThrow({ where: { id: stops[0].id } });
    expect(ticked.doneAt).not.toBeNull();
    expect(ticked.xpAwarded).toBeGreaterThan(0);
    await api().patch(`/api/v1/itinerary/stops/${stops[0].id}`).set(auth(u.token)).send({ done: false });
    const unticked = await prisma.itineraryStop.findUniqueOrThrow({ where: { id: stops[0].id } });
    expect(unticked.doneAt).toBeNull();
    expect(unticked.xpAwarded).toBe(ticked.xpAwarded);
  });

  it('a forgotten trip ends by itself and counts the km between places visited', async () => {
    const { u, day1, stops } = await planned();
    const run = (await api().post(`/api/v1/itinerary/days/${day1.id}/start`).set(auth(u.token))).body.data;
    for (const s of stops) await api().patch(`/api/v1/itinerary/stops/${s.id}`).set(auth(u.token)).send({ done: true });
    // Pretend it was started yesterday morning
    const yesterday = new Date(Date.now() - 26 * 3600_000);
    await prisma.dayRun.update({ where: { id: run.id }, data: { startedAt: yesterday } });
    await prisma.itineraryStop.updateMany({ where: { id: { in: stops.map((s) => s.id) } }, data: { doneAt: new Date(yesterday.getTime() + 3600_000) } });

    expect((await api().get('/api/v1/itinerary/run').set(auth(u.token))).body.data).toBeNull();
    const ended = await prisma.dayRun.findUniqueOrThrow({ where: { id: run.id } });
    expect(ended.endReason).toBe('auto');
    expect(ended.endedAt!.getTime() - yesterday.getTime()).toBe(14 * 3600_000); // closed when it went stale
    expect(ended.placesVisited).toBe(2);
    expect(ended.km).toBeGreaterThan(0); // Shaniwar Wada → Lal Mahal
    expect(ended.km).toBeLessThan(1);
  });

  it('treats the small hours as the same trip day', () => {
    const at = (iso: string) => new Date(iso);
    // 9 PM → 2 AM Pune: same trip day; 9 PM → 5 AM: the next one
    expect(isStale(at('2026-10-22T15:30:00Z'), at('2026-10-22T20:30:00Z'))).toBe(false);
    expect(isStale(at('2026-10-22T15:30:00Z'), at('2026-10-22T23:30:00Z'))).toBe(true);
    // Over 14 hours is always stale
    expect(isStale(at('2026-10-22T00:30:00Z'), at('2026-10-22T15:00:00Z'))).toBe(true);
  });

  describe('trip history', () => {
    /** Runs Day 1, ticks the given stops, ends it. */
    async function trip(u: { token: string }, dayId: number, stopIds: number[]) {
      const run = (await api().post(`/api/v1/itinerary/days/${dayId}/start`).set(auth(u.token))).body.data;
      for (const id of stopIds) await api().patch(`/api/v1/itinerary/stops/${id}`).set(auth(u.token)).send({ done: true });
      return (await api().post(`/api/v1/itinerary/runs/${run.id}/end`).set(auth(u.token)).send({ reason: 'complete' })).body.data;
    }
    const history = (token: string, cursor?: string) =>
      api().get('/api/v1/itinerary/runs').query(cursor ? { cursor } : {}).set(auth(token));

    it('needs a login', async () => {
      expect((await api().get('/api/v1/itinerary/runs')).status).toBe(401);
      expect((await api().get('/api/v1/itinerary/runs/1')).status).toBe(401);
      expect((await api().delete('/api/v1/itinerary/runs/1')).status).toBe(401);
    });

    it('lists ended trips with their places, and leaves out running and empty ones', async () => {
      const { u, day1, stops } = await planned();
      const done = await trip(u, day1.id, [stops[0].id, stops[1].id]);
      await trip(u, day1.id, []); // nothing visited: not history
      await api().post(`/api/v1/itinerary/days/${day1.id}/start`).set(auth(u.token)); // still running

      const res = await history(u.token);
      expect(res.status).toBe(200);
      expect(res.body.data.nextCursor).toBeNull();
      expect(res.body.data.trips).toHaveLength(1);
      const t = res.body.data.trips[0];
      expect(t).toMatchObject({ id: done.id, dayNumber: 1, summary: { placesVisited: 2 } });
      expect(t.visits.map((v: { name: string }) => v.name)).toEqual(['Shaniwar Wada', 'Lal Mahal']);
      expect(t.visits[0]).toMatchObject({ placeId: await placeId('Shaniwar Wada'), category: expect.any(String), xp: expect.any(Number) });
      expect(new Date(t.visits[0].at).getTime()).toBeGreaterThan(0);

      expect((await api().get(`/api/v1/itinerary/runs/${done.id}`).set(auth(u.token))).body.data).toEqual(t);
    });

    it('keeps the places after the plan changes', async () => {
      const { u, day1, stops } = await planned();
      const done = await trip(u, day1.id, [stops[0].id]);
      await api().delete(`/api/v1/itinerary/stops/${stops[0].id}`).set(auth(u.token));
      const t = (await api().get(`/api/v1/itinerary/runs/${done.id}`).set(auth(u.token))).body.data;
      expect(t.visits.map((v: { name: string }) => v.name)).toEqual(['Shaniwar Wada']);
    });

    it('pages newest first, even when a trip is removed between pages', async () => {
      const { u, day1 } = await planned();
      const placeIds = (await prisma.place.findMany({ select: { id: true }, take: 1 })).map((p) => p.id);
      // 23 finished trips, straight into the database (each visited one place)
      const base = Date.now() - 30 * 86400_000;
      for (let i = 0; i < 23; i++) {
        await prisma.dayRun.create({
          data: {
            userId: u.user.id,
            dayId: day1.id,
            dayNumber: 1,
            startedAt: new Date(base + i * 86400_000),
            endedAt: new Date(base + i * 86400_000 + 3600_000),
            endReason: 'complete',
            placesVisited: 1,
            xpEarned: 10,
            km: 0,
            visits: [{ placeId: placeIds[0], name: `Trip ${i}`, nameMr: null, category: null, area: null, at: new Date(base + i * 86400_000).toISOString(), xp: 10 }],
          },
        });
      }
      const first = (await history(u.token)).body.data;
      expect(first.trips).toHaveLength(20);
      expect(first.trips[0].visits[0].name).toBe('Trip 22');
      expect(first.nextCursor).toMatch(/^\d+\.\d+$/);

      // Removing the last trip of page 1 doesn't break page 2
      await api().delete(`/api/v1/itinerary/runs/${first.trips[19].id}`).set(auth(u.token));
      const second = (await history(u.token, first.nextCursor)).body.data;
      expect(second.trips.map((t: { visits: { name: string }[] }) => t.visits[0].name)).toEqual(['Trip 2', 'Trip 1', 'Trip 0']);
      expect(second.nextCursor).toBeNull();

      expect((await history(u.token, 'nope')).status).toBe(400);
    });

    it('removes a past trip only, never another user’s, and keeps XP and stamps', async () => {
      const { u, day1, stops } = await planned();
      const done = await trip(u, day1.id, [stops[0].id]);
      const xpBefore = (await prisma.user.findUniqueOrThrow({ where: { id: u.user.id } })).xp;

      const other = await signUp();
      expect((await api().get(`/api/v1/itinerary/runs/${done.id}`).set(auth(other.token))).status).toBe(404);
      expect((await api().delete(`/api/v1/itinerary/runs/${done.id}`).set(auth(other.token))).status).toBe(404);
      expect((await history(other.token)).body.data.trips).toEqual([]);

      const running = (await api().post(`/api/v1/itinerary/days/${day1.id}/start`).set(auth(u.token))).body.data;
      expect((await api().get(`/api/v1/itinerary/runs/${running.id}`).set(auth(u.token))).status).toBe(404);
      const busy = await api().delete(`/api/v1/itinerary/runs/${running.id}`).set(auth(u.token));
      expect(busy.status).toBe(409);
      expect(busy.body.error.code).toBe('RUN_RUNNING');

      const del = await api().delete(`/api/v1/itinerary/runs/${done.id}`).set(auth(u.token));
      expect(del.status).toBe(200);
      expect((await api().get(`/api/v1/itinerary/runs/${done.id}`).set(auth(u.token))).status).toBe(404);
      expect((await api().delete(`/api/v1/itinerary/runs/${done.id}`).set(auth(u.token))).status).toBe(404);
      expect((await prisma.user.findUniqueOrThrow({ where: { id: u.user.id } })).xp).toBe(xpBefore);
      expect(await prisma.stamp.count({ where: { userId: u.user.id } })).toBe(1);
      expect(await prisma.itineraryStop.count({ where: { id: stops[0].id, done: true } })).toBe(1);
    });
  });
});
