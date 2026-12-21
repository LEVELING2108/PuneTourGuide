import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { prisma } from '../src/lib/prisma';
import { seedCatalogue } from '../src/seed/run';
import { resetInboxCacheForTests } from '../src/v1/admin/inbox.service';
import { signedInAdmin } from './adminHelpers';
import { api, auth, resetUsers, signUp } from './helpers';

const A = '/api/v1/admin';
type Admin = Awaited<ReturnType<typeof signedInAdmin>>;
type Item = { id: string; group: string; type: string; unread: boolean; ongoing: boolean; link: string; [k: string]: unknown };

let owner: Admin;
let support: Admin;
let viewer: Admin;
let sosId: number;
let jobId: number;
let placeId: number;
let riyaId: number;

const bell = async (a: Admin) => {
  const res = await api().get(`${A}/notifications`).set(auth(a.token));
  expect(res.status).toBe(200);
  return res.body.data as { items: Item[]; unread: Record<string, number>; seenAt: string | null };
};
const search = (a: Admin, q: string, extra = '') => api().get(`${A}/search?q=${encodeURIComponent(q)}${extra}`).set(auth(a.token));

// Anything private that the test data holds; none of it may come back
const PRIVATE = ['18.5204', '73.8567', 'Aai', '9822012345', 'riya-inbox', 'Stairs are broken'];
const expectNothingPrivate = (body: unknown) => {
  const text = JSON.stringify(body);
  for (const p of PRIVATE) expect(text).not.toContain(p);
};

beforeAll(async () => {
  await seedCatalogue();
  await resetUsers();
  resetInboxCacheForTests();
  [owner, support, viewer] = await Promise.all([signedInAdmin('OWNER'), signedInAdmin('SUPPORT'), signedInAdmin('VIEWER')]);
  const riya = await signUp({ name: 'Riya Kulkarni', email: `riya-inbox-${Date.now()}@example.com` });
  riyaId = riya.user.id;
  await prisma.emergencyContact.create({ data: { userId: riyaId, name: 'Aai', relation: 'Mother', phone: '+919822012345', isPrimary: true } });
  sosId = (await prisma.sosEvent.create({ data: { userId: riyaId, sessionId: 'inbox', idempotencyKey: `inbox-${Date.now()}`, lat: 18.5204, lng: 73.8567, contactsAlerted: 2 } })).id;
  await prisma.smsMessage.create({ data: { userId: riyaId, kind: 'sos', toMasked: '+91 98XXX X2345', status: 'failed', provider: 'console' } });
  jobId = (await prisma.jobRun.create({ data: { job: 'help-refresh', status: 'FAILED', finishedAt: new Date(), note: 'Overpass said 429' } })).id;
  placeId = (await prisma.place.findFirstOrThrow({ where: { name: 'Shaniwar Wada' } })).id;
  await prisma.placeReport.create({ data: { placeId, userId: riyaId, kind: 'HOURS', note: 'Stairs are broken' } });
});

afterAll(async () => {
  await prisma.placeReport.deleteMany({ where: { userId: riyaId } });
  await prisma.jobRun.deleteMany({ where: { id: jobId } });
});

describe('the bell', () => {
  it('needs a signed-in admin', async () => {
    expect((await api().get(`${A}/notifications`)).status).toBe(401);
    expect((await api().post(`${A}/notifications/seen`)).status).toBe(401);
    expect((await api().get(`${A}/search?q=riya`)).status).toBe(401);
  });

  it('shows SOS alerts, failed texts, failed jobs and open reports, all unread at first', async () => {
    const data = await bell(owner);
    const byType = (t: string) => data.items.filter((i) => i.type === t);
    const sos = byType('sos').find((i) => i.link === `/safety/sos/${sosId}`);
    expect(sos).toMatchObject({ group: 'safety', user: 'Riya K.', contactsTexted: 2, markedSafeAt: null, unread: true });
    expect(byType('texts').find((i) => i.kind === 'sos')).toMatchObject({ group: 'safety', unread: true });
    expect(byType('job').find((i) => i.link === `/system/jobs/${jobId}`)).toMatchObject({ group: 'system', job: 'help-refresh', status: 'FAILED', unread: true });
    expect(byType('report').find((i) => i.placeId === placeId)).toMatchObject({ group: 'data', kind: 'hours', people: 1, link: `/places/${placeId}`, unread: true });
    expect(data.unread.all).toBeGreaterThanOrEqual(4);
    expect(data.unread.all).toBe(data.unread.safety + data.unread.system + data.unread.data);
    expectNothingPrivate(data);
  });

  it('cuts the list to what the role may open', async () => {
    // A Viewer sees dashboards but not places: no reports, no Marathi names
    const v = await bell(viewer);
    expect(v.items.some((i) => i.group === 'data')).toBe(false);
    expect(v.items.some((i) => i.type === 'sos')).toBe(true);

    // Without dashboards, only the places group is left
    await prisma.adminRoleGrant.update({ where: { role: 'SUPPORT' }, data: { permissions: ['users.view', 'places.edit'] } });
    try {
      const s = await bell(support);
      expect(s.items.length).toBeGreaterThan(0);
      expect(s.items.every((i) => i.group === 'data')).toBe(true);
    } finally {
      await prisma.adminRoleGrant.update({ where: { role: 'SUPPORT' }, data: { permissions: ['dashboards.view', 'users.view', 'users.reveal', 'places.edit'] } });
    }
  });

  it('"Mark all read" is per admin, and new events are unread again', async () => {
    const seen = await api().post(`${A}/notifications/seen`).set(auth(owner.token));
    expect(seen.status).toBe(200);
    const after = await bell(owner);
    expect(after.seenAt).toBe(seen.body.data.seenAt);
    expect(after.items.filter((i) => !i.ongoing).every((i) => !i.unread)).toBe(true);
    // Someone else's bell is untouched
    expect((await bell(viewer)).items.find((i) => i.link === `/safety/sos/${sosId}`)?.unread).toBe(true);

    // Marking the SOS safe is news again
    await prisma.sosEvent.update({ where: { id: sosId }, data: { cancelledAt: new Date(Date.now() + 1000) } });
    const later = (await bell(owner)).items.find((i) => i.link === `/safety/sos/${sosId}`);
    expect(later).toMatchObject({ unread: true });
    expect(later?.markedSafeAt).toBeTruthy();
  });

  it('keeps what is wrong right now on top, unread until fixed', async () => {
    resetInboxCacheForTests();
    const { env } = await import('../src/config/env');
    const was = env.SAFETY_SERVICE_URL;
    (env as { SAFETY_SERVICE_URL: string }).SAFETY_SERVICE_URL = 'http://127.0.0.1:9';
    try {
      await api().post(`${A}/notifications/seen`).set(auth(owner.token));
      const data = await bell(owner);
      expect(data.items[0]).toMatchObject({ type: 'service', service: 'safety', ongoing: true, unread: true, link: '/system' });
      expect(data.unread.system).toBeGreaterThanOrEqual(1);
    } finally {
      (env as { SAFETY_SERVICE_URL: string }).SAFETY_SERVICE_URL = was;
      resetInboxCacheForTests();
    }
  });
});

describe('search', () => {
  it('finds users by name, places and audit entries, masked', async () => {
    await api().get(`${A}/users/${riyaId}`).set(auth(owner.token)); // writes a "user.view" entry
    const res = await search(owner, 'riya');
    expect(res.status).toBe(200);
    const d = res.body.data;
    expect(d.users.find((u: { id: number }) => u.id === riyaId)).toMatchObject({ name: 'Riya Kulkarni' });
    expect(d.users[0].email).toMatch(/\*/);
    expectNothingPrivate(d);

    const places = (await search(owner, 'shaniwar')).body.data.places;
    expect(places[0]).toMatchObject({ id: placeId, name: 'Shaniwar Wada', status: 'published' });

    const byAction = await search(owner, String(riyaId), '&actions=user.view');
    expect(byAction.status).toBe(200);
    const audit = byAction.body.data.audit as { action: string; targetId: string }[];
    expect(audit.some((a) => a.action === 'user.view' && a.targetId === String(riyaId))).toBe(true);
  });

  it('never looks up an email or phone, and logs nothing', async () => {
    const before = await prisma.auditLog.count({ where: { action: 'user.search' } });
    const byEmail = (await search(owner, 'riya@example.com')).body.data;
    expect(byEmail).toMatchObject({ contact: 'email', users: [] });
    expect((await search(owner, '+91 98220 12345')).body.data).toMatchObject({ contact: 'phone', users: [] });
    expect(await prisma.auditLog.count({ where: { action: 'user.search' } })).toBe(before);
  });

  it('gives each role only its own groups', async () => {
    const v = (await search(viewer, 'riya')).body.data;
    expect(v).toMatchObject({ users: null, places: null, contact: null });
    expect(Array.isArray(v.audit)).toBe(true);
    const s = (await search(support, 'wada')).body.data;
    expect(Array.isArray(s.users)).toBe(true);
    expect(Array.isArray(s.places)).toBe(true);
  });

  it('checks what is typed', async () => {
    expect((await search(owner, 'r')).status).toBe(400);
    expect((await search(owner, ' ')).status).toBe(400);
    expect((await search(owner, '7')).status).toBe(200);
    expect((await search(owner, 'riya', '&actions=DROP TABLE')).status).toBe(400);
    expect((await search(owner, 'riya', '&extra=1')).status).toBe(400);
  });
});
