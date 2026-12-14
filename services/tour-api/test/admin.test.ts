import { beforeAll, describe, expect, it } from 'vitest';
import type { AdminRole } from '@prisma/client';
import { prisma } from '../src/lib/prisma';
import { adminUsersRepo } from '../src/v1/admin/admin.repository';
import { newSetupLink } from '../src/v1/admin/adminAuth.service';
import { codeAt, stepAt } from '../src/v1/admin/totp';
import { api, auth, resetUsers, signUp } from './helpers';

let n = 0;
const PASSWORD = 'Long-admin-password-42';

/** An admin with a setup link, as the admin:owner script or an invite would make. */
async function invite(role: AdminRole = 'OWNER') {
  n += 1;
  const email = `admin${n}-${Date.now()}@example.com`;
  const link = await newSetupLink();
  const admin = await adminUsersRepo.create({ email, name: `Admin ${n}`, role, setupTokenHash: link.tokenHash, setupExpiresAt: link.expiresAt });
  return { admin, email, token: link.token };
}

/** Invite + finish setup: a signed-in admin. */
async function signedInAdmin(role: AdminRole = 'OWNER') {
  const { admin, email, token } = await invite(role);
  const start = await api().post('/api/v1/admin/auth/setup/start').send({ token });
  const secret = start.body.data.secret as string;
  const res = await api()
    .post('/api/v1/admin/auth/setup/finish')
    .send({ token, password: PASSWORD, code: codeAt(secret, stepAt(Date.now())) });
  if (res.status !== 200) throw new Error(`setup failed: ${res.status} ${JSON.stringify(res.body)}`);
  return { id: admin.id, email, secret, token: res.body.data.accessToken as string, cookie: res.headers['set-cookie'] as unknown as string[] };
}

/** A code from the next step: the setup already used the current one. */
const nextCode = (secret: string) => codeAt(secret, stepAt(Date.now()) + 1);

const audits = (adminId: number) => prisma.auditLog.findMany({ where: { adminId }, orderBy: { id: 'asc' }, select: { action: true } });

beforeAll(async () => {
  await resetUsers();
});

describe('admin setup link', () => {
  it('shows the 2-step secret, then sets the password and signs in', async () => {
    const { token, email } = await invite();
    const start = await api().post('/api/v1/admin/auth/setup/start').send({ token });
    expect(start.status).toBe(200);
    expect(start.body.data).toMatchObject({ email, role: 'OWNER' });
    expect(start.body.data.otpauthUrl).toMatch(/^otpauth:\/\/totp\//);

    // Reloading the page shows the same secret
    const again = await api().post('/api/v1/admin/auth/setup/start').send({ token });
    expect(again.body.data.secret).toBe(start.body.data.secret);

    const wrong = await api().post('/api/v1/admin/auth/setup/finish').send({ token, password: PASSWORD, code: '000000' });
    expect(wrong.status).toBe(400);

    const short = await api()
      .post('/api/v1/admin/auth/setup/finish')
      .send({ token, password: 'short', code: codeAt(start.body.data.secret, stepAt(Date.now())) });
    expect(short.status).toBe(400);

    const done = await api()
      .post('/api/v1/admin/auth/setup/finish')
      .send({ token, password: PASSWORD, code: codeAt(start.body.data.secret, stepAt(Date.now())) });
    expect(done.status).toBe(200);
    expect(done.body.data.accessToken).toBeTruthy();
    expect(done.body.data.admin).toMatchObject({ email, role: 'OWNER' });
    expect(String(done.headers['set-cookie'])).toMatch(/pe_admin_rt=.*HttpOnly.*SameSite=Strict/i);
    expect(JSON.stringify(done.body)).not.toContain('refreshToken');

    // The link works once
    const reuse = await api().post('/api/v1/admin/auth/setup/start').send({ token });
    expect(reuse.status).toBe(410);
  });

  it('refuses an expired link', async () => {
    const { admin, token } = await invite();
    await prisma.adminUser.update({ where: { id: admin.id }, data: { setupExpiresAt: new Date(Date.now() - 1000) } });
    const res = await api().post('/api/v1/admin/auth/setup/start').send({ token });
    expect(res.status).toBe(410);
  });
});

describe('admin sign-in', () => {
  it('needs the password, then a 2-step code that works once', async () => {
    const a = await signedInAdmin();

    const badPw = await api().post('/api/v1/admin/auth/login').send({ email: a.email, password: 'Wrong-password-000' });
    expect(badPw.status).toBe(401);

    const unknown = await api().post('/api/v1/admin/auth/login').send({ email: 'nobody@example.com', password: PASSWORD });
    expect(unknown.status).toBe(401);
    expect(unknown.body.error.code).toBe(badPw.body.error.code);

    const login = await api().post('/api/v1/admin/auth/login').send({ email: a.email.toUpperCase(), password: PASSWORD });
    expect(login.status).toBe(200);
    expect(login.body.data.accessToken).toBeUndefined();
    const ticket = login.body.data.ticket as string;

    // The ticket alone is not a session
    expect((await api().get('/api/v1/admin/me').set(auth(ticket))).status).toBe(401);

    const wrong = await api().post('/api/v1/admin/auth/2fa').send({ ticket, code: '123456' });
    expect(wrong.status).toBe(401);

    const code = nextCode(a.secret);
    const ok = await api().post('/api/v1/admin/auth/2fa').send({ ticket, code });
    expect(ok.status).toBe(200);
    expect(ok.body.data.accessToken).toBeTruthy();

    const replay = await api().post('/api/v1/admin/auth/2fa').send({ ticket, code });
    expect(replay.status).toBe(401);

    expect((await audits(a.id)).map((r) => r.action)).toEqual([
      'admin.setup',
      'admin.login.failed',
      'admin.login.failed',
      'admin.login',
      'admin.login.failed',
    ]);
  });

  it('refuses a disabled admin, even with a valid token', async () => {
    const a = await signedInAdmin();
    expect((await api().get('/api/v1/admin/me').set(auth(a.token))).status).toBe(200);
    await prisma.adminUser.update({ where: { id: a.id }, data: { disabledAt: new Date() } });
    expect((await api().get('/api/v1/admin/me').set(auth(a.token))).status).toBe(401);
    const login = await api().post('/api/v1/admin/auth/login').send({ email: a.email, password: PASSWORD });
    expect(login.status).toBe(401);
  });

  it('rate-limits password attempts', async () => {
    const statuses: number[] = [];
    for (let i = 0; i < 11; i += 1) {
      const res = await api()
        .post('/api/v1/admin/auth/login')
        .set('X-Test-Rate-Limit', 'on')
        .send({ email: 'limit@example.com', password: 'Wrong-password-000' });
      statuses.push(res.status);
    }
    expect(statuses.at(-1)).toBe(429);
  });
});

describe('admin and app tokens never mix', () => {
  it('refuses an app token on admin routes and an admin token on app routes', async () => {
    const user = await signUp();
    const a = await signedInAdmin();
    expect((await api().get('/api/v1/admin/me').set(auth(user.token))).status).toBe(401);
    expect((await api().get('/api/v1/users/me').set(auth(a.token))).status).toBe(401);
    expect((await api().get('/api/v1/admin/me')).status).toBe(401);
  });
});

describe('/admin/me', () => {
  it("returns the admin's role and permissions, read from the database", async () => {
    const a = await signedInAdmin('SUPPORT');
    const me = await api().get('/api/v1/admin/me').set(auth(a.token));
    expect(me.status).toBe(200);
    expect(me.body.data).toMatchObject({ id: a.id, role: 'SUPPORT', permissions: ['dashboards.view', 'users.view', 'users.reveal', 'places.edit'] });
    expect(JSON.stringify(me.body)).not.toMatch(/passwordHash|totpSecret|setupToken/);

    await prisma.adminUser.update({ where: { id: a.id }, data: { role: 'VIEWER' } });
    const after = await api().get('/api/v1/admin/me').set(auth(a.token));
    expect(after.body.data.permissions).toEqual(['dashboards.view']);
  });
});

describe('admin sessions', () => {
  it('rotates the refresh cookie and ends every session if an old one comes back', async () => {
    const a = await signedInAdmin();
    const first = await api().post('/api/v1/admin/auth/refresh').set('Cookie', a.cookie);
    expect(first.status).toBe(200);
    const rotated = first.headers['set-cookie'] as unknown as string[];

    // The old cookie again: treated as stolen, everything is signed out
    const reuse = await api().post('/api/v1/admin/auth/refresh').set('Cookie', a.cookie);
    expect(reuse.status).toBe(401);
    const afterReuse = await api().post('/api/v1/admin/auth/refresh').set('Cookie', rotated);
    expect(afterReuse.status).toBe(401);
  });

  it('signs out', async () => {
    const a = await signedInAdmin();
    const out = await api().post('/api/v1/admin/auth/logout').set(auth(a.token)).set('Cookie', a.cookie);
    expect(out.status).toBe(200);
    expect((await api().post('/api/v1/admin/auth/refresh').set('Cookie', a.cookie)).status).toBe(401);
    expect((await audits(a.id)).map((r) => r.action)).toContain('admin.logout');
  });
});

describe('audit log', () => {
  it('is append-only in the database', async () => {
    const a = await signedInAdmin();
    await expect(prisma.auditLog.updateMany({ where: { adminId: a.id }, data: { action: 'edited' } })).rejects.toThrow(/append-only/);
    await expect(prisma.auditLog.deleteMany({ where: { adminId: a.id } })).rejects.toThrow(/append-only/);
    await expect(prisma.$executeRawUnsafe('TRUNCATE "AuditLog"')).rejects.toThrow(/append-only/);
    expect((await audits(a.id)).length).toBeGreaterThan(0);
  });
});
