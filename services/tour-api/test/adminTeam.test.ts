import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import * as email from '../src/clients/email';
import { prisma } from '../src/lib/prisma';
import { codeAt, stepAt } from '../src/v1/admin/totp';
import { ADMIN_PASSWORD, signedInAdmin } from './adminHelpers';
import { api, auth, resetUsers } from './helpers';

const A = '/api/v1/admin';
type Admin = Awaited<ReturnType<typeof signedInAdmin>>;
type Item = { id: number; email: string; role: string; status: string };

let owner: Admin;
let n = 0;
const freshEmail = () => `invited${(n += 1)}-${Date.now()}@example.com`;
const tokenOf = (link: string) => link.split('#')[1];
const lastAudit = () => prisma.auditLog.findFirstOrThrow({ orderBy: { id: 'desc' } });
const invite = (body: object) => api().post(`${A}/admins`).set(auth(owner.token)).send(body);
const me = (token: string) => api().get(`${A}/me`).set(auth(token));
const login = (a: Admin) => api().post(`${A}/auth/login`).send({ email: a.email, password: ADMIN_PASSWORD });
const saveRole = (role: string, permissions: string[]) => api().patch(`${A}/roles/${role}`).set(auth(owner.token)).send({ permissions });
const inList = async (id: number) => ((await api().get(`${A}/admins`).set(auth(owner.token))).body.data.items as Item[]).find((a) => a.id === id);

async function setUp(link: string) {
  const token = tokenOf(link);
  const secret = (await api().post(`${A}/auth/setup/start`).send({ token })).body.data.secret as string;
  return api()
    .post(`${A}/auth/setup/finish`)
    .send({ token, password: ADMIN_PASSWORD, code: codeAt(secret, stepAt(Date.now())) });
}

// The test database is kept between runs, and other test files expect the default roles
const DEFAULTS = {
  ADMIN: ['dashboards.view', 'users.view', 'users.reveal', 'users.suspend', 'users.export', 'places.edit', 'places.manage', 'jobs.run'],
  SUPPORT: ['dashboards.view', 'users.view', 'users.reveal', 'places.edit'],
  VIEWER: ['dashboards.view'],
};
const restoreRoles = async () => {
  for (const [role, permissions] of Object.entries(DEFAULTS)) {
    await prisma.adminRoleGrant.update({ where: { role: role as keyof typeof DEFAULTS }, data: { permissions, updatedById: null } });
  }
};

beforeAll(async () => {
  await resetUsers();
  owner = await signedInAdmin('OWNER');
});
beforeEach(restoreRoles);
afterAll(restoreRoles);

describe('who can manage admins', () => {
  it('is the Owner only, on every route', async () => {
    const admin = await signedInAdmin('ADMIN');
    const calls = [
      () => api().get(`${A}/admins`),
      () => api().get(`${A}/roles`),
      () => api().post(`${A}/admins`).send({ email: freshEmail(), name: 'Nope', role: 'VIEWER' }),
      () => api().post(`${A}/admins/${admin.id}/setup-link`),
      () => api().patch(`${A}/admins/${admin.id}`).send({ role: 'VIEWER' }),
      () => api().post(`${A}/admins/${admin.id}/disable`).send({}),
      () => api().post(`${A}/admins/${admin.id}/enable`),
      () => api().patch(`${A}/roles/support`).send({ permissions: [] }),
    ];
    for (const call of calls) expect((await call().set(auth(admin.token))).status).toBe(403);
    expect((await api().get(`${A}/admins`)).status).toBe(401);
  });
});

describe('inviting', () => {
  it('gives a link to pass on when email is off; it works once and signs them in with their role', async () => {
    const to = freshEmail();
    const res = await invite({ email: to.toUpperCase(), name: 'Sanika Darekar', role: 'SUPPORT' });
    expect(res.status).toBe(201);
    expect(res.headers['cache-control']).toContain('no-store');
    const { id, link, emailed, expiresAt } = res.body.data;
    expect(emailed).toBe(false);
    expect(link).toContain('/setup#');
    const days = (Date.parse(expiresAt) - Date.now()) / 86_400_000;
    expect(days).toBeGreaterThan(6.9);
    expect(days).toBeLessThanOrEqual(7);

    const row = await lastAudit();
    expect(row).toMatchObject({ adminId: owner.id, action: 'admin.invite', targetType: 'admin', targetId: String(id), meta: { role: 'SUPPORT' } });
    expect(JSON.stringify(row)).not.toContain(tokenOf(link));

    expect(await inList(id)).toMatchObject({ email: to, role: 'SUPPORT', status: 'invited', twoStep: false });
    const done = await setUp(link);
    expect(done.body.data.admin).toMatchObject({ role: 'SUPPORT', permissions: DEFAULTS.SUPPORT });
    expect((await api().post(`${A}/auth/setup/start`).send({ token: tokenOf(link) })).status).toBe(410);
    expect(await inList(id)).toMatchObject({ status: 'active', twoStep: true, inviteExpiresAt: null });
  });

  it('emails the link when email is on and then never shows it; a failed email falls back to the link', async () => {
    const provider = vi.spyOn(email, 'emailProvider').mockReturnValue('resend');
    const send = vi.spyOn(email, 'sendEmail').mockResolvedValue();
    try {
      const to = freshEmail();
      const res = await invite({ email: to, name: 'Aman <b>Kumar</b>', role: 'ADMIN' });
      expect(res.body.data).toEqual({ id: expect.any(Number), emailed: true, expiresAt: expect.any(String) });
      expect(send).toHaveBeenCalledTimes(1);
      const mail = send.mock.calls[0][0];
      expect(mail.to).toBe(to);
      expect(mail.text).toContain('/setup#');
      expect(mail.html).not.toContain('<b>');

      send.mockRejectedValue(new Error('mail is down'));
      const failed = await invite({ email: freshEmail(), name: 'Riya', role: 'VIEWER' });
      expect(failed.body.data.emailed).toBe(false);
      expect(failed.body.data.link).toContain('/setup#');
    } finally {
      provider.mockRestore();
      send.mockRestore();
    }
  });

  it('refuses an email that is already an admin, and never makes an Owner', async () => {
    expect((await invite({ email: owner.email, name: 'Again', role: 'ADMIN' })).body.error.code).toBe('ADMIN_EXISTS');
    expect((await invite({ email: freshEmail(), name: 'Boss', role: 'OWNER' })).status).toBe(400);
  });

  it('answers two invites for one email at the same moment without a crash', async () => {
    const to = freshEmail();
    const both = await Promise.all([invite({ email: to, name: 'Twice', role: 'VIEWER' }), invite({ email: to, name: 'Twice', role: 'VIEWER' })]);
    expect(both.map((r) => r.status).sort()).toEqual([201, 409]);
  });

  it('sends the invite again; the first link stops working', async () => {
    const first = (await invite({ email: freshEmail(), name: 'Dev', role: 'VIEWER' })).body.data;
    const again = await api().post(`${A}/admins/${first.id}/setup-link`).set(auth(owner.token));
    expect((await lastAudit()).action).toBe('admin.invite.resend');
    expect((await api().post(`${A}/auth/setup/start`).send({ token: tokenOf(first.link) })).status).toBe(410);
    expect((await setUp(again.body.data.link)).status).toBe(200);
  });
});

describe('managing an admin', () => {
  it('changes a role, effective on the next request', async () => {
    const a = await signedInAdmin('SUPPORT');
    expect((await api().get(`${A}/users`).set(auth(a.token))).status).toBe(200);
    const change = (role: string) => api().patch(`${A}/admins/${a.id}`).set(auth(owner.token)).send({ role });
    expect((await change('VIEWER')).status).toBe(200);
    expect((await api().get(`${A}/users`).set(auth(a.token))).status).toBe(403);
    expect((await me(a.token)).body.data).toMatchObject({ role: 'VIEWER', permissions: ['dashboards.view'] });
    expect(await lastAudit()).toMatchObject({ action: 'admin.role', meta: { from: 'SUPPORT', to: 'VIEWER' } });
    expect((await change('OWNER')).status).toBe(400);
  });

  it('resets a lost 2-step phone: old password, code and sessions stop at once', async () => {
    const a = await signedInAdmin('ADMIN');
    const res = await api().post(`${A}/admins/${a.id}/setup-link`).set(auth(owner.token));
    expect((Date.parse(res.body.data.expiresAt) - Date.now()) / 3_600_000).toBeLessThanOrEqual(24);
    expect((await lastAudit()).action).toBe('admin.setup.relinked');
    expect((await me(a.token)).status).toBe(401);
    expect((await api().post(`${A}/auth/refresh`).set('Cookie', a.cookie)).status).toBe(401);
    expect((await login(a)).status).toBe(401);
    expect((await setUp(res.body.data.link)).status).toBe(200);
  });

  it('disables at once and enables again with the same sign-in', async () => {
    const a = await signedInAdmin('SUPPORT');
    await api().post(`${A}/admins/${a.id}/disable`).set(auth(owner.token)).send({ reason: 'Left the team' });
    expect(await lastAudit()).toMatchObject({ action: 'admin.disable', reason: 'Left the team' });
    expect((await me(a.token)).status).toBe(401);
    expect((await api().post(`${A}/auth/refresh`).set('Cookie', a.cookie)).status).toBe(401);
    expect((await login(a)).status).toBe(401);
    expect((await api().post(`${A}/admins/${a.id}/setup-link`).set(auth(owner.token))).body.error.code).toBe('ADMIN_IS_DISABLED');
    await api().post(`${A}/admins/${a.id}/enable`).set(auth(owner.token));
    expect((await login(a)).status).toBe(200);
  });

  it('kills an unused invite when the person is disabled, even after enabling them again', async () => {
    const invited = (await invite({ email: freshEmail(), name: 'Never came', role: 'VIEWER' })).body.data;
    await api().post(`${A}/admins/${invited.id}/disable`).set(auth(owner.token)).send({});
    expect((await inList(invited.id))?.status).toBe('disabled');
    await api().post(`${A}/admins/${invited.id}/enable`).set(auth(owner.token));
    expect((await inList(invited.id))?.status).toBe('expired');
    expect((await api().post(`${A}/auth/setup/start`).send({ token: tokenOf(invited.link) })).status).toBe(410);
  });

  it('never touches an Owner', async () => {
    const other = await signedInAdmin('OWNER');
    for (const id of [owner.id, other.id]) {
      expect((await api().post(`${A}/admins/${id}/disable`).set(auth(owner.token)).send({})).body.error.code).toBe('OWNER_LOCKED');
      expect((await api().patch(`${A}/admins/${id}`).set(auth(owner.token)).send({ role: 'VIEWER' })).body.error.code).toBe('OWNER_LOCKED');
      expect((await api().post(`${A}/admins/${id}/setup-link`).set(auth(owner.token))).body.error.code).toBe('OWNER_LOCKED');
    }
    expect((await me(owner.token)).status).toBe(200);
    expect((await api().post(`${A}/admins/99999999/enable`).set(auth(owner.token))).status).toBe(404);
  });
});

describe('editing a role', () => {
  it('starts with the permissions used until now', async () => {
    const { roles } = (await api().get(`${A}/roles`).set(auth(owner.token))).body.data as { roles: { role: keyof typeof DEFAULTS | 'OWNER'; permissions: string[]; edited: unknown }[] };
    expect(roles.map((r) => r.role)).toEqual(['OWNER', 'ADMIN', 'SUPPORT', 'VIEWER']);
    expect(roles[0].permissions).toHaveLength(10);
    for (const r of roles.slice(1)) expect(r).toEqual({ role: r.role, permissions: DEFAULTS[r.role as keyof typeof DEFAULTS], edited: null });
  });

  it('adds and removes a permission for people already signed in, and records both', async () => {
    const s = await signedInAdmin('SUPPORT');
    const res = await saveRole('support', ['dashboards.view', 'places.edit', 'places.manage']);
    expect(res.body.data).toEqual({ role: 'SUPPORT', permissions: ['dashboards.view', 'places.edit', 'places.manage'] });
    expect((await api().get(`${A}/users`).set(auth(s.token))).status).toBe(403);
    expect((await me(s.token)).body.data.permissions).toContain('places.manage');
    const row = await lastAudit();
    expect(row).toMatchObject({ action: 'role.edit', targetType: 'role', targetId: 'SUPPORT', meta: { added: 'places.manage', removed: 'users.view, users.reveal' } });
    // Saving the same again writes nothing
    await saveRole('support', ['places.manage', 'places.edit', 'dashboards.view']);
    expect((await lastAudit()).id).toBe(row.id);
  });

  it('refuses Owner-only and unknown permissions, half pairs, and the Owner role', async () => {
    expect((await saveRole('admin', ['users.view', 'users.delete'])).body.error.code).toBe('OWNER_ONLY_PERMISSION');
    expect((await saveRole('admin', ['admins.manage'])).status).toBe(400);
    expect((await saveRole('admin', ['locations.view'])).status).toBe(400);
    expect((await saveRole('support', ['users.reveal'])).body.error.code).toBe('PERMISSION_NEEDS_ANOTHER');
    expect((await saveRole('owner', [])).status).toBe(400);
  });
});
