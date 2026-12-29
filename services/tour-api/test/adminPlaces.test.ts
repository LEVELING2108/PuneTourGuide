import type { AdminRole } from '@prisma/client';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { prisma } from '../src/lib/prisma';
import { seedCatalogue } from '../src/seed/run';
import { invalidateCache } from '../src/services/cacheService';
import { signedInAdmin } from './adminHelpers';
import { api, auth, resetUsers, signUp } from './helpers';

type Admin = Awaited<ReturnType<typeof signedInAdmin>>;
const admins = {} as Record<AdminRole, Admin>;

const NEW_PLACE = {
  name: 'Zz Admin Test Wada',
  nameMr: 'विश्रामबाग वाडा',
  category: 'Heritage',
  kind: 'Wada',
  area: 'Sadashiv Peth',
  description: 'Peshwa-era mansion with carved wooden balconies.',
  descriptionMr: null,
  hours: '9:00 AM - 6:00 PM',
  opensAt: 540,
  closesAt: 1080,
  entryFee: '₹15',
  free: false,
  visitMinutes: 45,
  accessible: false,
  weakSignal: false,
  pin: [18.5106, 73.8521],
};

const as = (a: Admin) => ({
  get: (path: string) => api().get(`/api/v1/admin${path}`).set(auth(a.token)),
  post: (path: string, body: object = {}) => api().post(`/api/v1/admin${path}`).set(auth(a.token)).send(body),
  patch: (path: string, body: object) => api().patch(`/api/v1/admin${path}`).set(auth(a.token)).send(body),
});

const publicList = (q: string) => api().get('/api/v1/places').query({ q, limit: 50 });
const lastAudit = () => prisma.auditLog.findFirstOrThrow({ orderBy: { id: 'desc' } });

/** A new place, published, as an Owner would add it. */
async function addPlace(more: object = {}, publish = true) {
  const res = await as(admins.OWNER).post('/places', { ...NEW_PLACE, ...more });
  expect(res.status).toBe(201);
  const id = res.body.data.id as number;
  if (publish) expect((await as(admins.OWNER).post(`/places/${id}/publish`)).status).toBe(200);
  return id;
}

const detail = async (id: number) => (await as(admins.OWNER).get(`/places/${id}`)).body.data;

beforeAll(async () => {
  for (const role of ['OWNER', 'ADMIN', 'SUPPORT', 'VIEWER'] as const) admins[role] = await signedInAdmin(role);
  await seedCatalogue();
});

beforeEach(async () => {
  await resetUsers();
  await prisma.place.deleteMany({ where: { name: { startsWith: 'Zz Admin Test Wada' } } });
  await invalidateCache('tour:*');
});

// Put the catalogue back as the other test files expect it
afterAll(async () => {
  await prisma.place.deleteMany({ where: { name: { startsWith: 'Zz Admin Test Wada' } } });
  await prisma.place.updateMany({ where: { curated: true }, data: { status: 'PUBLISHED', adminEditedAt: null } });
  await seedCatalogue();
  await invalidateCache('tour:*');
});

describe('who can do what', () => {
  it('lists and edits for Owner, Admin and Support; adds, publishes and hides for Owner and Admin', async () => {
    const id = await addPlace();
    for (const role of ['OWNER', 'ADMIN', 'SUPPORT', 'VIEWER'] as const) {
      const a = as(admins[role]);
      const canEdit = role !== 'VIEWER';
      const canManage = role === 'OWNER' || role === 'ADMIN';
      expect([role, (await a.get('/places')).status]).toEqual([role, canEdit ? 200 : 403]);
      expect([role, (await a.get(`/places/${id}`)).status]).toEqual([role, canEdit ? 200 : 403]);

      const { updatedAt } = await detail(id);
      const edit = await a.patch(`/places/${id}`, { entryFee: `₹${role.length}`, expectedUpdatedAt: updatedAt });
      expect([role, edit.status]).toEqual([role, canEdit ? 200 : 403]);

      expect([role, (await a.post('/places', NEW_PLACE)).status]).toEqual([role, canManage ? 201 : 403]);
      const hide = await a.post(`/places/${id}/hide`);
      expect([role, hide.status]).toEqual([role, canManage ? 200 : 403]);
      if (canManage) expect((await a.post(`/places/${id}/show`)).status).toBe(200);
    }
  });
});

describe('list', () => {
  it('counts the catalogue and filters drafts, hidden places and missing Marathi names', async () => {
    const draft = await addPlace({ name: 'Zz Admin Test Wada draft', nameMr: null }, false);
    const res = await as(admins.SUPPORT).get('/places').query({ filter: 'drafts' });
    expect(res.status).toBe(200);
    expect(res.body.data.items.map((p: { id: number }) => p.id)).toEqual([draft]);
    expect(res.body.data.items[0]).toMatchObject({ status: 'draft', curated: true, checkIns7d: 0 });
    expect(res.body.data.totals).toMatchObject({ drafts: 1, hidden: 0 });
    expect(res.body.data.totals.published).toBeGreaterThanOrEqual(52);

    const missing = await as(admins.OWNER).get('/places').query({ filter: 'missing-marathi' });
    expect(missing.body.data.items.map((p: { id: number }) => p.id)).toContain(draft);

    const search = await as(admins.OWNER).get('/places').query({ q: 'shaniwar' });
    expect(search.body.data.items.map((p: { name: string }) => p.name)).toContain('Shaniwar Wada');
  });

  it('pages through every curated place', async () => {
    const first = await as(admins.OWNER).get('/places').query({ limit: 20 });
    expect(first.body.data.items).toHaveLength(20);
    const next = await as(admins.OWNER).get('/places').query({ limit: 20, cursor: first.body.data.nextCursor });
    expect(next.body.data.items[0].id).not.toBe(first.body.data.items[0].id);
  });
});

describe('add and publish', () => {
  it('keeps a draft out of the app until it is published', async () => {
    const id = await addPlace({}, false);
    expect(await lastAudit()).toMatchObject({ action: 'place.create', targetType: 'place', targetId: String(id), adminId: admins.OWNER.id });
    expect((await publicList('Zz Admin Test')).body.data).toEqual([]);
    expect((await api().get(`/api/v1/places/${id}`)).status).toBe(404);
    const user = await signUp();
    expect((await api().post('/api/v1/itinerary/stops').set(auth(user.token)).send({ placeId: id })).status).toBe(404);

    // The nearest hospital is filled in, and the draft is curated
    const d = await detail(id);
    expect(d).toMatchObject({ status: 'draft', curated: true, pin: NEW_PLACE.pin, nameMr: 'विश्रामबाग वाडा' });
    expect(d.hospital.name).toBeTruthy();

    expect((await as(admins.ADMIN).post(`/places/${id}/publish`)).status).toBe(200);
    expect(await lastAudit()).toMatchObject({ action: 'place.publish', adminId: admins.ADMIN.id });
    expect((await publicList('Zz Admin Test')).body.data.map((p: { id: number }) => p.id)).toEqual([id]);
    expect((await api().get(`/api/v1/places/${id}`)).status).toBe(200);
  });

  it('refuses bad hours, a pin far from Pune and a second publish', async () => {
    const one = await as(admins.OWNER).post('/places', { ...NEW_PLACE, closesAt: null });
    expect([one.status, one.body.error.code]).toEqual([400, 'PLACE_HOURS']);
    const backwards = await as(admins.OWNER).post('/places', { ...NEW_PLACE, opensAt: 1080, closesAt: 540 });
    expect([backwards.status, backwards.body.error.code]).toEqual([400, 'PLACE_HOURS']);
    const far = await as(admins.OWNER).post('/places', { ...NEW_PLACE, pin: [28.61, 77.2] });
    expect([far.status, far.body.error.code]).toEqual([400, 'VALIDATION_FAILED']);
    const extra = await as(admins.OWNER).post('/places', { ...NEW_PLACE, xp: 500 });
    expect(extra.status).toBe(400);

    const id = await addPlace();
    const again = await as(admins.OWNER).post(`/places/${id}/publish`);
    expect([again.status, again.body.error.code]).toEqual([409, 'PLACE_STATE']);
  });

  it('deletes a draft, never a published place', async () => {
    const draft = await addPlace({}, false);
    expect((await as(admins.OWNER).post(`/places/${draft}/discard`)).status).toBe(200);
    expect(await prisma.place.findUnique({ where: { id: draft } })).toBeNull();
    expect(await lastAudit()).toMatchObject({ action: 'place.discard', targetId: String(draft) });

    const live = await addPlace();
    const res = await as(admins.OWNER).post(`/places/${live}/discard`);
    expect([res.status, res.body.error.code]).toEqual([409, 'PLACE_STATE']);
  });
});

describe('edit', () => {
  it('saves only what changed, goes live at once and keeps who changed what', async () => {
    const id = await addPlace();
    // Warm the app's cache first: the edit must still show straight away
    expect((await publicList('Zz Admin Test')).body.data[0].entryFee).toBe('₹15');

    const before = await detail(id);
    const res = await as(admins.SUPPORT).patch(`/places/${id}`, {
      entryFee: '₹20',
      opensAt: 600,
      name: NEW_PLACE.name,
      descriptionMr: 'पेशवेकालीन वाडा, नक्षीकाम केलेल्या लाकडी सज्जांसह.',
      expectedUpdatedAt: before.updatedAt,
    });
    expect(res.status).toBe(200);
    expect(res.body.data.changed).toEqual(['descriptionMr', 'opensAt', 'entryFee']);

    const entry = await lastAudit();
    expect(entry).toMatchObject({ action: 'place.edit', adminId: admins.SUPPORT.id, targetId: String(id) });
    expect(entry.meta).toMatchObject({ changed: 'descriptionMr, opensAt, entryFee', entryFee: '₹15 → ₹20', opensAt: '9:00 AM → 10:00 AM', descriptionMr: 'edited' });

    const after = await detail(id);
    expect(after.history[0]).toMatchObject({ action: 'place.edit', changes: { entryFee: '₹15 → ₹20' } });
    expect(after.history[0].admin).toBeTruthy();
    expect(after.editedAt).not.toBeNull();

    const shown = (await publicList('Zz Admin Test')).body.data[0];
    expect(shown.entryFee).toBe('₹20');
    expect((await api().get(`/api/v1/places/${id}`)).body.data.descriptionMr).toContain('पेशवेकालीन');
  });

  it('moving the pin moves the place on the map and its nearest hospital', async () => {
    const id = await addPlace();
    const { updatedAt } = await detail(id);
    // Sinhagad
    const res = await as(admins.OWNER).patch(`/places/${id}`, { pin: [18.3663, 73.7559], expectedUpdatedAt: updatedAt });
    expect(res.status).toBe(200);
    const near = await api().get('/api/v1/places').query({ near: '18.3663,73.7559', radiusKm: 1, limit: 5 });
    expect(near.body.data.map((p: { id: number }) => p.id)).toContain(id);
    expect((await lastAudit()).meta).toMatchObject({ pin: '18.51060, 73.85210 → 18.36630, 73.75590' });
  });

  it('refuses a save over someone else’s newer one, and changes nothing', async () => {
    const id = await addPlace();
    const { updatedAt } = await detail(id);
    expect((await as(admins.OWNER).patch(`/places/${id}`, { entryFee: '₹30', expectedUpdatedAt: updatedAt })).status).toBe(200);
    const audits = await prisma.auditLog.count();
    const stale = await as(admins.ADMIN).patch(`/places/${id}`, { entryFee: '₹40', expectedUpdatedAt: updatedAt });
    expect([stale.status, stale.body.error.code]).toEqual([409, 'PLACE_CHANGED']);
    expect((await detail(id)).entryFee).toBe('₹30');
    expect(await prisma.auditLog.count()).toBe(audits);
  });

  it('a save with nothing changed writes nothing', async () => {
    const id = await addPlace();
    const { updatedAt } = await detail(id);
    const audits = await prisma.auditLog.count();
    const res = await as(admins.OWNER).patch(`/places/${id}`, { entryFee: '₹15', expectedUpdatedAt: updatedAt });
    expect(res.body.data.changed).toEqual([]);
    expect(await prisma.auditLog.count()).toBe(audits);
  });
});

describe('hide and show', () => {
  it('takes a place out of Explore, search, routes and offline packs, but not out of plans and saves', async () => {
    const shaniwar = await prisma.place.findFirstOrThrow({ where: { name: 'Shaniwar Wada' } });
    const user = await signUp();
    const u = auth(user.token);
    expect((await api().put(`/api/v1/places/${shaniwar.id}/save`).set(u)).status).toBe(200);
    expect((await api().post('/api/v1/itinerary/stops').set(u).send({ placeId: shaniwar.id })).status).toBe(201);
    const routeHad = JSON.stringify((await api().get('/api/v1/routes')).body.data).includes(`"placeId":${shaniwar.id},`);
    expect((await api().get('/api/v1/offline-packs/old-pune')).body.data.places.some((p: { name: string }) => p.name === 'Shaniwar Wada')).toBe(true);

    const hide = await as(admins.OWNER).post(`/places/${shaniwar.id}/hide`, { note: 'Closed for repairs' });
    expect(hide.status).toBe(200);
    expect(await lastAudit()).toMatchObject({ action: 'place.hide', meta: { note: 'Closed for repairs' } });

    const ids = async () => (await publicList('Shaniwar')).body.data.map((p: { id: number }) => p.id);
    expect(await ids()).not.toContain(shaniwar.id);
    expect((await api().get('/api/v1/places/categories')).status).toBe(200);
    expect((await api().get('/api/v1/offline-packs/old-pune')).body.data.places.some((p: { name: string }) => p.name === 'Shaniwar Wada')).toBe(false);
    if (routeHad) expect(JSON.stringify((await api().get('/api/v1/routes')).body.data)).not.toContain(`"placeId":${shaniwar.id},`);

    // Already planned and saved: still there and still opens. New saves and plan stops: refused
    expect((await api().get(`/api/v1/places/${shaniwar.id}`)).status).toBe(200);
    const saved = await api().get('/api/v1/places').query({ saved: 'true' }).set(u);
    expect(saved.body.data.map((p: { id: number }) => p.id)).toContain(shaniwar.id);
    const plan = await api().get('/api/v1/itinerary').set(u);
    expect(JSON.stringify(plan.body.data)).toContain('Shaniwar Wada');
    const other = await signUp();
    expect((await api().put(`/api/v1/places/${shaniwar.id}/save`).set(auth(other.token))).status).toBe(404);
    expect((await api().delete(`/api/v1/places/${shaniwar.id}/save`).set(u)).status).toBe(200);

    expect((await as(admins.OWNER).post(`/places/${shaniwar.id}/hide`)).status).toBe(409);
    expect((await as(admins.OWNER).post(`/places/${shaniwar.id}/show`)).status).toBe(200);
    expect(await ids()).toContain(shaniwar.id);
  });
});

describe('the seed leaves admin edits alone', () => {
  it('keeps a renamed and edited place as the admin left it, without adding it again', async () => {
    const lal = await prisma.place.findFirstOrThrow({ where: { catalogueName: 'Lal Mahal' } });
    const { updatedAt } = await detail(lal.id);
    const res = await as(admins.OWNER).patch(`/places/${lal.id}`, { name: 'Lal Mahal (renamed)', entryFee: '₹99', expectedUpdatedAt: updatedAt });
    expect(res.status).toBe(200);

    // The app finds a place's own photo by its catalogue name, so every response keeps it after a rename
    const renamed = { name: 'Lal Mahal (renamed)', catalogueName: 'Lal Mahal' };
    const u = auth((await signUp()).token);
    expect((await api().get(`/api/v1/places/${lal.id}`)).body.data).toMatchObject(renamed);
    const { stop, day } = (await api().post('/api/v1/itinerary/stops').set(u).send({ placeId: lal.id })).body.data;
    expect(stop.place).toMatchObject(renamed);
    const run = (await api().post(`/api/v1/itinerary/days/${day.id}/start`).set(u)).body.data;
    await api().patch(`/api/v1/itinerary/stops/${stop.id}`).set(u).send({ done: true });
    await api().post(`/api/v1/itinerary/runs/${run.id}/end`).set(u).send({ reason: 'user' });
    expect((await api().get(`/api/v1/itinerary/runs/${run.id}`).set(u)).body.data.visits).toEqual([expect.objectContaining(renamed)]);
    expect((await api().get('/api/v1/users/me/stamps').set(u)).body.data.stamps).toEqual([expect.objectContaining(renamed)]);

    await seedCatalogue();
    const now = await prisma.place.findUniqueOrThrow({ where: { id: lal.id } });
    expect(now).toMatchObject({ name: 'Lal Mahal (renamed)', entryFee: '₹99' });
    expect(await prisma.place.count({ where: { OR: [{ name: 'Lal Mahal' }, { catalogueName: 'Lal Mahal' }] } })).toBe(1);
  });

  it('still updates catalogue places nobody edited, and never changes a status', async () => {
    const sinhagad = await prisma.place.findFirstOrThrow({ where: { catalogueName: 'Sinhagad Fort' } });
    await prisma.place.update({ where: { id: sinhagad.id }, data: { entryFee: 'stale' } });
    await prisma.place.update({ where: { id: sinhagad.id }, data: { status: 'HIDDEN' } });
    await seedCatalogue();
    const now = await prisma.place.findUniqueOrThrow({ where: { id: sinhagad.id } });
    expect(now.entryFee).not.toBe('stale');
    expect(now.status).toBe('HIDDEN');
    await prisma.place.update({ where: { id: sinhagad.id }, data: { status: 'PUBLISHED' } });
  });
});

describe('user reports', () => {
  const report = (token: string, id: number, body: object) => api().post(`/api/v1/places/${id}/reports`).set(auth(token)).send(body);
  const xpOf = async (id: number) => (await prisma.user.findUniqueOrThrow({ where: { id }, select: { xp: true } })).xp;

  beforeEach(() => prisma.placeReport.deleteMany());

  it('needs a signed-in user, a published place, and a note for "other"', async () => {
    const id = await addPlace();
    expect((await api().post(`/api/v1/places/${id}/reports`).send({ kind: 'hours' })).status).toBe(401);
    const u = await signUp();
    const other = await report(u.token, id, { kind: 'other' });
    expect([other.status, other.body.error.code]).toEqual([400, 'VALIDATION_FAILED']);
    expect((await report(u.token, id, { kind: 'wrong' })).status).toBe(400);
    const draft = await addPlace({ name: 'Zz Admin Test Wada draft' }, false);
    expect((await report(u.token, draft, { kind: 'hours' })).status).toBe(404);
  });

  it('keeps one open report per person and problem, and shows it on the place', async () => {
    const id = await addPlace();
    const u = await signUp();
    const first = await report(u.token, id, { kind: 'hours', note: 'Closes at 1:30 on weekdays' });
    expect(first.status).toBe(201);
    expect(first.body.data).toMatchObject({ created: true, myReport: { kind: 'hours', status: 'open', xp: 0 } });
    const again = await report(u.token, id, { kind: 'hours', note: 'Still wrong' });
    expect(again.body.data.created).toBe(false);
    expect(await prisma.placeReport.count({ where: { placeId: id } })).toBe(1);

    const detail = await api().get(`/api/v1/places/${id}`).set(auth(u.token));
    expect(detail.body.data.myReport).toMatchObject({ kind: 'hours', status: 'open' });
    // Nobody else sees it
    expect((await api().get(`/api/v1/places/${id}`)).body.data.myReport).toBeNull();
  });

  it('allows 10 reports a day per person', async () => {
    const u = await signUp();
    const ids = await prisma.place.findMany({ where: { curated: true, status: 'PUBLISHED' }, take: 11, select: { id: true } });
    const limited = (id: number) => api().post(`/api/v1/places/${id}/reports`).set(auth(u.token)).set('X-Test-Rate-Limit', 'on').send({ kind: 'fee' });
    for (const p of ids.slice(0, 10)) expect((await limited(p.id)).status).toBe(201);
    expect((await limited(ids[10].id)).status).toBe(429);
    // Per account: someone else can still report
    const other = await signUp();
    expect((await api().post(`/api/v1/places/${ids[10].id}/reports`).set(auth(other.token)).set('X-Test-Rate-Limit', 'on').send({ kind: 'fee' })).status).toBe(201);
  });

  it('groups open reports for admins, by user id only', async () => {
    const id = await addPlace();
    const [a, b] = [await signUp(), await signUp()];
    await report(a.token, id, { kind: 'hours', note: 'Closes at 1:30' });
    await report(b.token, id, { kind: 'hours' });
    await report(b.token, id, { kind: 'fee', note: '₹20 now' });

    const res = await as(admins.SUPPORT).get('/places/reports');
    expect(res.status).toBe(200);
    const groups = res.body.data.groups.filter((g: { placeId: number }) => g.placeId === id);
    expect(groups.map((g: { kind: string; count: number }) => [g.kind, g.count])).toEqual([
      ['hours', 2],
      ['fee', 1],
    ]);
    expect(groups[0].reports[1]).toMatchObject({ userId: a.user.id, note: 'Closes at 1:30' });
    expect(JSON.stringify(res.body)).not.toContain(a.email);

    expect((await as(admins.VIEWER).get('/places/reports')).status).toBe(403);
    const list = await as(admins.OWNER).get('/places').query({ q: 'Zz Admin Test' });
    expect(list.body.data.items[0].openReports).toBe(3);
    expect(list.body.data.totals.openReports).toBe(3);
    expect((await detail(id)).reports).toHaveLength(2);
  });

  it('fixing thanks each reporter once with 5 XP, and the app tells them', async () => {
    const id = await addPlace();
    const [a, b] = [await signUp(), await signUp()];
    await report(a.token, id, { kind: 'hours' });
    await report(b.token, id, { kind: 'hours' });
    await report(b.token, id, { kind: 'fee' });
    const before = [await xpOf(a.user.id), await xpOf(b.user.id)];

    const fix = await as(admins.SUPPORT).post(`/places/${id}/reports/hours/fix`, { thank: true });
    expect(fix.status).toBe(200);
    expect(fix.body.data).toEqual({ reports: 2, people: 2, xpEach: 5 });
    expect([await xpOf(a.user.id), await xpOf(b.user.id)]).toEqual([before[0] + 5, before[1] + 5]);
    expect(await lastAudit()).toMatchObject({ action: 'place.reports.fix', adminId: admins.SUPPORT.id, targetId: String(id), meta: { kind: 'hours', reports: 2, people: 2, xpEach: 5 } });

    const mine = await api().get(`/api/v1/places/${id}`).set(auth(a.token));
    expect(mine.body.data.myReport).toMatchObject({ kind: 'hours', status: 'fixed', xp: 5 });
    // The fee report is still open; fixing hours again finds nothing
    expect(await prisma.placeReport.count({ where: { placeId: id, status: 'OPEN' } })).toBe(1);
    const again = await as(admins.SUPPORT).post(`/places/${id}/reports/hours/fix`, { thank: true });
    expect([again.status, again.body.error.code]).toEqual([409, 'NO_OPEN_REPORTS']);
    expect(await xpOf(a.user.id)).toBe(before[0] + 5);
    // A new report of the same problem can be made once the old one is closed
    expect((await report(a.token, id, { kind: 'hours' })).body.data.created).toBe(true);
  });

  it('dismissing closes the reports without XP, with the admin’s note in the audit log', async () => {
    const id = await addPlace();
    const u = await signUp();
    await report(u.token, id, { kind: 'closed', note: 'Shut today' });
    const xp = await xpOf(u.user.id);
    const res = await as(admins.OWNER).post(`/places/${id}/reports/closed/dismiss`, { note: 'Only closed for a festival' });
    expect(res.body.data).toEqual({ reports: 1, people: 1, xpEach: 0 });
    expect(await xpOf(u.user.id)).toBe(xp);
    expect(await lastAudit()).toMatchObject({ action: 'place.reports.dismiss', meta: { kind: 'closed', note: 'Only closed for a festival' } });
    expect((await api().get(`/api/v1/places/${id}`).set(auth(u.token))).body.data.myReport).toMatchObject({ status: 'dismissed', xp: 0 });
  });

  it('goes when the account is deleted, and closed reports go after 180 days', async () => {
    const id = await addPlace();
    const u = await signUp();
    await report(u.token, id, { kind: 'fee' });
    await prisma.user.delete({ where: { id: u.user.id } });
    expect(await prisma.placeReport.count({ where: { placeId: id } })).toBe(0);

    const v = await signUp();
    await report(v.token, id, { kind: 'fee' });
    await report(v.token, id, { kind: 'hours' });
    await prisma.placeReport.updateMany({ where: { placeId: id, kind: 'FEE' }, data: { status: 'FIXED', resolvedAt: new Date(Date.now() - 181 * 86_400_000) } });
    const { runCleanup } = await import('../src/v1/maintenance/cleanup.service');
    const results = await runCleanup();
    expect(results.find((r) => r.name === 'closed place reports')?.rows).toBe(1);
    expect(await prisma.placeReport.findMany({ where: { placeId: id }, select: { kind: true } })).toEqual([{ kind: 'HOURS' }]);
  });
});
