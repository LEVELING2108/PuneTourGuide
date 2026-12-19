import IORedis from 'ioredis';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { env } from '../src/config/env';
import { prisma } from '../src/lib/prisma';
import { seedCatalogue } from '../src/seed/run';
import { pastPuneDays, runDailyStats } from '../src/v1/admin/dailyStats.service';
import { withJobRun } from '../src/v1/admin/jobRun';
import { readTraffic, setTrafficRedisForTests } from '../src/v1/admin/traffic';
import { signedInAdmin } from './adminHelpers';
import { api, auth, resetUsers, signUp } from './helpers';

type Admin = Awaited<ReturnType<typeof signedInAdmin>>;
let owner: Admin;
let support: Admin;
let viewer: Admin;
let riya: { id: number; email: string };
let arjunId: number;
let sosId: number;
let shareId: number;

const PRIVATE = ['18.52', '73.85', 'O+', 'Aai', '9822012345', '9876543412', 'peanuts'];
const expectNothingPrivate = (body: unknown) => {
  const text = JSON.stringify(body);
  for (const p of PRIVATE) expect(text).not.toContain(p);
};

const get = (a: Admin, path: string) => api().get(`/api/v1/admin${path}`).set(auth(a.token));

beforeAll(async () => {
  // A fresh test database (CI) has no places yet
  await seedCatalogue();
  await resetUsers();
  await prisma.dailyStat.deleteMany();
  await prisma.jobRun.deleteMany();
  [owner, support, viewer] = await Promise.all([signedInAdmin('OWNER'), signedInAdmin('SUPPORT'), signedInAdmin('VIEWER')]);

  const r = await signUp({ name: 'Riya Kulkarni' });
  riya = { id: r.user.id, email: r.email };
  arjunId = (await prisma.user.create({ data: { name: 'Arjun Mehta', phone: '+919876543412', phoneVerified: true, language: 'mr' } })).id;

  const wada = await prisma.place.findFirstOrThrow({ where: { name: 'Shaniwar Wada' } });
  await prisma.stamp.create({ data: { userId: riya.id, placeId: wada.id } });
  await prisma.emergencyContact.create({ data: { userId: riya.id, name: 'Aai', relation: 'Mother', phone: '+919822012345', isPrimary: true } });
  await prisma.medicalProfile.create({ data: { userId: riya.id, bloodGroup: 'O+', allergiesEnc: 'peanuts' } });
  sosId = (
    await prisma.sosEvent.create({ data: { userId: riya.id, sessionId: 's1', idempotencyKey: `k1-${Date.now()}`, lat: 18.5204, lng: 73.8567, contactsAlerted: 1 } })
  ).id;
  await prisma.sosEvent.create({
    data: { userId: arjunId, sessionId: 's2', idempotencyKey: `k2-${Date.now()}`, lat: 18.52, lng: 73.85, contactsAlerted: 0, cancelledAt: new Date() },
  });
  const sms = await prisma.smsMessage.create({ data: { userId: riya.id, kind: 'trip', toMasked: '+91 98XXX X2345', status: 'sent', provider: 'console' } });
  shareId = (await prisma.tripShare.create({ data: { userId: riya.id, sessionId: `share-${Date.now()}`, contactsNotified: 1, smsLogIds: [sms.id] } })).id;
  await prisma.smsMessage.create({ data: { userId: riya.id, kind: 'sos', toMasked: '+91 98XXX X2345', status: 'failed', provider: 'console' } });
});

describe('who can see what', () => {
  it('lets every role see dashboards, but only Support and up see users', async () => {
    expect((await get(viewer, '/overview')).status).toBe(200);
    expect((await get(viewer, '/safety')).status).toBe(200);
    expect((await get(viewer, '/system')).status).toBe(200);
    expect((await get(viewer, '/users')).status).toBe(403);
    expect((await get(viewer, `/users/${riya.id}`)).status).toBe(403);
    expect((await get(support, '/users')).status).toBe(200);
    expect((await api().get('/api/v1/admin/overview')).status).toBe(401);
  });
});

describe('overview', () => {
  it('counts sign-ups, check-ins, SOS alerts and top places', async () => {
    const res = await get(owner, '/overview?range=24h&days=7');
    expect(res.status).toBe(200);
    const d = res.body.data;
    expect(d.kpis.current).toMatchObject({ signups: 2, checkIns: 1, sosAlerts: 2, sosMarkedSafe: 1, tripShares: 1, smsSent: 1, smsFailed: 1 });
    expect(d.kpis.current.activeUsers).toBeGreaterThanOrEqual(1);
    expect(d.topPlaces[0]).toMatchObject({ name: 'Shaniwar Wada', checkIns: 1 });
    expect(d.series).toHaveLength(7);
    expect(d.series.at(-1)).toMatchObject({ partial: true, signups: 2 });
    expect(d.totals.signIn).toMatchObject({ email: 1, phone: 1, google: 0 });
    expect(d.services.database.up).toBe(true);
    expect(d.needsAttention.map((x: { kind: string }) => x.kind)).toContain('sms');
    expectNothingPrivate(d);
  });

  it('refuses a range it does not know', async () => {
    expect((await get(owner, '/overview?range=1y')).status).toBe(400);
    expect((await get(owner, '/overview?days=12')).status).toBe(400);
  });
});

describe('users', () => {
  it('lists users with masked email and phone', async () => {
    const res = await get(support, '/users');
    expect(res.status).toBe(200);
    const byName = Object.fromEntries(res.body.data.items.map((u: { name: string }) => [u.name, u]));
    expect(byName['Riya Kulkarni'].email).toBe(`u***@example.com`);
    expect(byName['Riya Kulkarni'].signIn).toEqual(['email']);
    expect(byName['Arjun Mehta'].phone).toBe('+91 98••• ••412');
    expect(byName['Arjun Mehta'].email).toBeNull();
    expect(JSON.stringify(res.body)).not.toContain(riya.email);
    expectNothingPrivate(res.body);
  });

  it('searches by name, id, method and language', async () => {
    expect((await get(support, '/users?q=riya')).body.data.items.map((u: { id: number }) => u.id)).toEqual([riya.id]);
    expect((await get(support, `/users?q=${arjunId}`)).body.data.items[0].id).toBe(arjunId);
    expect((await get(support, '/users?method=phone')).body.data.items.map((u: { id: number }) => u.id)).toEqual([arjunId]);
    expect((await get(support, '/users?language=mr')).body.data.total).toBe(1);
  });

  it('logs a lookup by phone or email, with the field but never the value', async () => {
    const res = await get(support, `/users?q=${encodeURIComponent('+91 98765 43412')}`);
    expect(res.body.data.items.map((u: { id: number }) => u.id)).toEqual([arjunId]);
    const byEmail = await get(support, `/users?q=${encodeURIComponent(riya.email.toUpperCase())}`);
    expect(byEmail.body.data.total).toBe(1);
    const rows = await prisma.auditLog.findMany({ where: { adminId: support.id, action: 'user.search' }, orderBy: { id: 'asc' } });
    expect(rows.map((r) => r.field)).toEqual(['phone', 'email']);
    expect(JSON.stringify(rows)).not.toMatch(/9876543412|@example\.com/);
  });

  it('pages with a cursor', async () => {
    const first = await get(support, '/users?limit=1');
    expect(first.body.data.items).toHaveLength(1);
    const next = await get(support, `/users?limit=1&cursor=${first.body.data.nextCursor}`);
    expect(next.body.data.items[0].id).toBeLessThan(first.body.data.items[0].id);
  });

  it('opens a profile with counts only, and logs the view', async () => {
    const res = await get(support, `/users/${riya.id}`);
    expect(res.status).toBe(200);
    expect(res.body.data.activity).toMatchObject({ stamps: 1, sosAlerts: 1, tripShares: 1, emergencyContactCount: 1 });
    expect(res.body.data.levelName).toBe('Newcomer');
    expectNothingPrivate(res.body);
    const views = await prisma.auditLog.findMany({ where: { adminId: support.id, action: 'user.view' } });
    expect(views.map((v) => v.targetId)).toEqual([String(riya.id)]);
    expect((await get(support, '/users/999999')).status).toBe(404);
  });
});

describe('safety', () => {
  it('shows events and counts with short names and no positions', async () => {
    const res = await get(viewer, '/safety?days=30');
    expect(res.status).toBe(200);
    const d = res.body.data;
    expect(d.totals).toMatchObject({ sosAlerts: 2, sosMarkedSafe: 1, sosStillOpen: 1, tripShares: 1 });
    expect(d.sms.sos).toMatchObject({ failed: 1 });
    const names = d.recentSos.map((e: { user: { name: string } }) => e.user.name).sort();
    expect(names).toEqual(['Arjun M.', 'Riya K.']);
    expect(JSON.stringify(d)).not.toMatch(/Kulkarni|Mehta/);
    expectNothingPrivate(d);
  });

  it('opens an SOS event and a live share, and logs both views', async () => {
    const sos = await get(viewer, `/safety/sos/${sosId}`);
    expect(sos.status).toBe(200);
    expect(sos.body.data).toMatchObject({ id: sosId, outcome: 'open', contactsTexted: 1, texts: { sos: { failed: 1 } } });
    expectNothingPrivate(sos.body);
    const share = await get(viewer, `/safety/shares/${shareId}`);
    expect(share.body.data).toMatchObject({ id: shareId, status: 'live', texts: { sent: 1 } });
    const actions = (await prisma.auditLog.findMany({ where: { adminId: viewer.id }, select: { action: true } })).map((r) => r.action);
    expect(actions).toEqual(expect.arrayContaining(['sos.view', 'share.view']));
  });
});

describe('daily stats job', () => {
  it('fills missing days, then only redoes yesterday, and records each run', async () => {
    const yesterday = pastPuneDays(1)[0];
    // A check-in yesterday afternoon (Pune time)
    const wada = await prisma.place.findFirstOrThrow({ where: { name: 'Shaniwar Wada' } });
    await prisma.stamp.create({ data: { userId: arjunId, placeId: wada.id, collectedAt: new Date(`${yesterday}T15:00:00+05:30`) } });

    expect(await runDailyStats(3)).toEqual({ rows: 3 });
    expect(await prisma.dailyStat.count()).toBe(3);
    const row = await prisma.dailyStat.findUniqueOrThrow({ where: { day: new Date(`${yesterday}T00:00:00Z`) } });
    expect(row.checkIns).toBe(1);

    expect(await runDailyStats(3)).toEqual({ rows: 1 });
    const runs = await prisma.jobRun.findMany({ where: { job: 'daily-stats' } });
    expect(runs.map((r) => r.status)).toEqual(['OK', 'OK']);

    const series = (await get(owner, '/overview?days=7')).body.data.series;
    expect(series.at(-2)).toMatchObject({ day: yesterday, checkIns: 1 });
  });

  it('records a failed run and still throws', async () => {
    await expect(
      withJobRun('help-refresh', async (log) => {
        log('downloading');
        throw new Error('Overpass busy');
      })
    ).rejects.toThrow('Overpass busy');
    const run = await prisma.jobRun.findFirstOrThrow({ where: { job: 'help-refresh' }, orderBy: { id: 'desc' } });
    expect(run.status).toBe('FAILED');
    expect(run.log).toMatch(/downloading[\s\S]*failed: Overpass busy/);
  });
});

describe('system', () => {
  it('shows services, nightly jobs and the process', async () => {
    const res = await get(viewer, '/system');
    expect(res.status).toBe(200);
    const d = res.body.data;
    expect(d.services.database.up).toBe(true);
    expect(d.monitors).toEqual({ configured: false });
    expect(d.jobs.latest.map((j: { job: string }) => j.job).sort()).toEqual(['daily-stats', 'help-refresh']);
    expect(d.sms.provider).toBe('console');
    expect(d.process.memoryMb.rss).toBeGreaterThan(0);
    const job = await get(viewer, `/jobs/${d.jobs.latest[0].id}`);
    expect(job.status).toBe(200);
    expect(job.body.data.log).toBeTruthy();
  });
});

describe('traffic', () => {
  // The app's tests keep the shared cache in memory; this one counts in a real Redis (local or CI)
  let redis: IORedis;
  beforeAll(async () => {
    redis = new IORedis(env.REDIS_URL, { lazyConnect: true, maxRetriesPerRequest: 1 });
    await redis.connect();
    await clearTraffic(redis);
    setTrafficRedisForTests(redis);
  });
  afterAll(async () => {
    setTrafficRedisForTests(null);
    await clearTraffic(redis);
    redis.disconnect();
  });

  it('says when it is not recording', async () => {
    setTrafficRedisForTests(null);
    const res = await get(owner, '/traffic?range=24h');
    expect(res.body.data).toEqual({ recording: false, range: '24h' });
    setTrafficRedisForTests(redis);
  });

  it('counts app requests by route pattern, not admin or health calls', async () => {
    const wada = await prisma.place.findFirstOrThrow({ where: { name: 'Shaniwar Wada' } });
    await api().get(`/api/v1/places/${wada.id}`);
    await api().get(`/api/v1/places/${wada.id}`).set('X-Client', 'native');
    await api().get('/api/v1/health/ready');
    await api().get('/api/v1/no-such-route');

    const route = (body: { data: { topRoutes: { route: string; requests: number }[] } }, name: string) => body.data.topRoutes.find((r) => r.route === name);
    let res = await get(owner, '/traffic?range=24h');
    for (let i = 0; i < 20 && (route(res.body, 'GET /api/v1/places/:id')?.requests ?? 0) < 2; i += 1) {
      await new Promise((r) => setTimeout(r, 100));
      res = await get(owner, '/traffic?range=24h');
    }
    const d = res.body.data;
    expect(d.recording).toBe(true);
    expect(route(res.body, 'GET /api/v1/places/:id')).toMatchObject({ requests: 2, serverErrors: 0 });
    expect(route(res.body, 'GET (not found)')).toMatchObject({ requests: 1, clientErrors: 1 });
    expect(d.byClient).toEqual({ web: 2, android: 1 });
    expect(d.totals.requests).toBe(3);
    expect(d.topRoutes.some((r: { route: string }) => r.route.includes('/admin') || r.route.includes('/health'))).toBe(false);
    // Same address and browser: one visitor
    expect(d.visitors.at(-1).count).toBe(1);
    expect(d.series).toHaveLength(24);

    const week = await get(owner, '/traffic?range=7d');
    expect(week.body.data.totals.requests).toBe(3);
    expect(week.body.data.series.length).toBeGreaterThanOrEqual(7);

    // Nothing in Redis holds an address or a real URL
    const keys = await redis.keys('tour:test:traffic:*');
    const fields = (await Promise.all(keys.filter((k) => k.includes(':h:')).map((k) => redis.hkeys(k)))).flat();
    expect(fields.join(' ')).not.toMatch(new RegExp(`/places/${wada.id}\\b|127\\.0\\.0\\.1|::1`));
  });
});

describe('traffic just after midnight in Pune', () => {
  it("includes today's visitors before the first full UTC hour of the day", async () => {
    const redis = new IORedis(env.REDIS_URL, { lazyConnect: true, maxRetriesPerRequest: 1 });
    await redis.connect();
    try {
      await clearTraffic(redis);
      setTrafficRedisForTests(redis);
      await redis.pfadd('tour:test:traffic:v:2026-12-20', 'someone');
      const d = await readTraffic('24h', Date.parse('2026-12-19T18:34:00Z')); // 00:04 on the 20th in Pune
      expect(d.recording && d.visitors.at(-1)).toEqual({ day: '2026-12-20', count: 1 });
      expect(d.recording && d.series).toHaveLength(24);
    } finally {
      setTrafficRedisForTests(null);
      await clearTraffic(redis);
      redis.disconnect();
    }
  });
});

async function clearTraffic(r: IORedis) {
  const keys = await r.keys('tour:test:traffic:*');
  if (keys.length) await r.del(...keys);
}

describe('audit log', () => {
  it('lists entries with the admin who made them, and filters by action', async () => {
    const res = await get(viewer, '/audit?action=user.');
    expect(res.status).toBe(200);
    expect(res.body.data.items.length).toBeGreaterThan(0);
    expect(res.body.data.items.every((r: { action: string }) => r.action.startsWith('user.'))).toBe(true);
    expect(res.body.data.items[0].admin).toMatchObject({ name: expect.any(String), role: expect.any(String) });
    const one = await get(viewer, `/audit/${res.body.data.items[0].id}`);
    expect(one.body.data.id).toBe(res.body.data.items[0].id);
    expect(JSON.stringify(res.body)).not.toMatch(/passwordHash|totpSecret/);
  });
});
