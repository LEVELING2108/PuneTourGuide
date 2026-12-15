import type { AdminRole } from '@prisma/client';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

// Capture emails and texts instead of sending them, and stand in for Google's token check
vi.mock('../src/clients/email', async (orig) => ({ ...(await orig<typeof import('../src/clients/email')>()), sendEmail: vi.fn(async () => undefined) }));
vi.mock('../src/clients/sms', async (orig) => ({
  ...(await orig<typeof import('../src/clients/sms')>()),
  sendSms: vi.fn(async () => ({ provider: 'test', providerId: 'p1' })),
  smsProvider: () => 'test',
}));
const google = vi.hoisted(() => ({ payload: {} as Record<string, unknown> }));
vi.mock('google-auth-library', () => ({
  OAuth2Client: class {
    async verifyIdToken() {
      return { getPayload: () => google.payload };
    }
  },
}));

import { sendEmail } from '../src/clients/email';
import { sendSms, type Sms } from '../src/clients/sms';
import { env } from '../src/config/env';
import { prisma } from '../src/lib/prisma';
import { invalidateCache } from '../src/services/cacheService';
import { csvCell } from '../src/v1/admin/userActions.service';
import { signedInAdmin } from './adminHelpers';
import { api, auth, resetUsers, signUp } from './helpers';

type Admin = Awaited<ReturnType<typeof signedInAdmin>>;
const admins = {} as Record<AdminRole, Admin>;
const mails = vi.mocked(sendEmail);
const texts = () => vi.mocked(sendSms).mock.calls.map((c) => c[0] as Sms);
const REASON = 'Support ticket: #182 trip not saving';
const PHONE = '+919876543210';

const act = (a: Admin, path: string, body: object = { reason: REASON }) => api().post(`/api/v1/admin${path}`).set(auth(a.token)).send(body);
const lastAudit = () => prisma.auditLog.findFirstOrThrow({ orderBy: { id: 'desc' } });
const suspend = (id: number, duration = 'until_restored', more = {}) => act(admins.OWNER, `/users/${id}/suspend`, { duration, reason: REASON, ...more });

beforeAll(async () => {
  for (const role of ['OWNER', 'ADMIN', 'SUPPORT', 'VIEWER'] as const) admins[role] = await signedInAdmin(role);
});

beforeEach(async () => {
  await resetUsers();
  await invalidateCache('tour:*');
  mails.mockClear();
  vi.mocked(sendSms).mockClear();
});

describe('who can do what', () => {
  const MATRIX: [string, (id: number) => object, AdminRole[]][] = [
    ['reveal', () => ({ field: 'email', reason: REASON }), ['OWNER', 'ADMIN', 'SUPPORT']],
    ['password-reset', () => ({ reason: REASON }), ['OWNER', 'ADMIN']],
    ['sign-out', () => ({ reason: REASON }), ['OWNER', 'ADMIN']],
    ['suspend', () => ({ duration: '24h', reason: REASON }), ['OWNER', 'ADMIN']],
    ['restore', () => ({ reason: REASON }), ['OWNER', 'ADMIN']],
    ['export', () => ({ reason: REASON }), ['OWNER', 'ADMIN']],
    ['delete', (id) => ({ confirmId: id, reason: REASON }), ['OWNER']],
  ];

  it.each(MATRIX)('%s: only the right roles, and never without a reason', async (name, body, allowed) => {
    for (const role of ['OWNER', 'ADMIN', 'SUPPORT', 'VIEWER'] as const) {
      const u = await signUp();
      const id = u.user.id as number;
      if (name === 'restore') await suspend(id);
      const path = name === 'export' ? '/users/export' : `/users/${id}/${name}`;
      const before = await prisma.auditLog.count();
      const ok = allowed.includes(role);

      const { reason: _reason, ...noReason } = body(id) as { reason: string };
      const missing = await act(admins[role], path, noReason);
      expect([role, missing.status, missing.body.error.code]).toEqual(ok ? [role, 400, 'REASON_REQUIRED'] : [role, 403, 'ADMIN_FORBIDDEN']);

      const res = await act(admins[role], path, body(id));
      expect([role, res.status]).toEqual([role, ok ? 200 : 403]);
      expect(await prisma.auditLog.count()).toBe(before + (ok ? 1 : 0));
      if (ok) expect(await lastAudit()).toMatchObject({ adminId: admins[role].id, reason: REASON, targetType: 'user' });
    }
  });

  it('refuses people who are not signed in, and app users', async () => {
    const u = await signUp();
    expect((await api().post(`/api/v1/admin/users/${u.user.id}/suspend`).send({ duration: '24h', reason: REASON })).status).toBe(401);
    expect((await api().post(`/api/v1/admin/users/${u.user.id}/delete`).set(auth(u.token)).send({ confirmId: u.user.id, reason: REASON })).status).toBe(401);
  });
});

describe('reveal', () => {
  it('returns one full value and logs the field, never the value', async () => {
    const u = await signUp();
    const res = await act(admins.SUPPORT, `/users/${u.user.id}/reveal`, { field: 'email', reason: REASON });
    expect(res.body.data).toEqual({ field: 'email', value: u.email, seconds: 60 });
    expect(res.headers['cache-control']).toBe('no-store');
    const entry = await lastAudit();
    expect(entry).toMatchObject({ action: 'user.reveal', targetId: String(u.user.id), field: 'email' });
    expect(JSON.stringify(entry)).not.toContain(u.email);

    expect((await act(admins.SUPPORT, `/users/${u.user.id}/reveal`, { field: 'phone', reason: REASON })).body.error.code).toBe('NOTHING_TO_REVEAL');
    expect((await act(admins.SUPPORT, `/users/${u.user.id}/reveal`, { field: 'contacts', reason: REASON })).status).toBe(400);
    await prisma.user.update({ where: { id: u.user.id }, data: { phone: PHONE } });
    expect((await act(admins.SUPPORT, `/users/${u.user.id}/reveal`, { field: 'phone', reason: REASON })).body.data.value).toBe(PHONE);
  });

  it('stops at 10 an hour for one admin, without stopping another', async () => {
    const u = await signUp();
    const a = await signedInAdmin('SUPPORT');
    const b = await signedInAdmin('SUPPORT');
    const reveal = (who: Admin) => act(who, `/users/${u.user.id}/reveal`, { field: 'email', reason: REASON }).set('X-Test-Rate-Limit', 'on');
    const codes: number[] = [];
    for (let i = 0; i < 11; i++) codes.push((await reveal(a)).status);
    expect(codes).toEqual([...Array(10).fill(200), 429]);
    expect((await reveal(b)).status).toBe(200);
  });
});

describe('password reset and sign-out', () => {
  it('emails the user a working link and never shows it to the admin', async () => {
    const u = await signUp();
    const res = await act(admins.ADMIN, `/users/${u.user.id}/password-reset`);
    expect(res.body.data).toEqual({ sent: true, signedOut: false });
    expect(mails).toHaveBeenCalledTimes(1);
    expect(mails.mock.calls[0][0].to).toBe(u.email);
    const token = /token=([\w-]+)/.exec(mails.mock.calls[0][0].text)![1];
    expect(JSON.stringify(res.body) + JSON.stringify(await lastAudit())).not.toContain(token);
    // Still signed in: the box was not ticked
    expect((await api().post('/api/v1/auth/refresh').set('Cookie', u.cookie)).status).toBe(200);
    expect((await api().post('/api/v1/auth/password/reset').send({ token, password: 'Another-horse-10' })).status).toBe(200);
    expect((await api().post('/api/v1/auth/login').send({ email: u.email, password: 'Another-horse-10' })).status).toBe(200);
  });

  it('can end every session too, needs an email, and says when the email failed', async () => {
    const u = await signUp();
    expect((await act(admins.ADMIN, `/users/${u.user.id}/password-reset`, { signOutAll: true, reason: REASON })).body.data.signedOut).toBe(true);
    expect((await api().post('/api/v1/auth/refresh').set('Cookie', u.cookie)).status).toBe(401);

    mails.mockRejectedValueOnce(new Error('provider down'));
    const failed = await act(admins.ADMIN, `/users/${u.user.id}/password-reset`);
    expect([failed.status, failed.body.error.code]).toEqual([502, 'EMAIL_FAILED']);

    const noEmail = await prisma.user.create({ data: { name: 'Arjun', phone: PHONE } });
    expect((await act(admins.ADMIN, `/users/${noEmail.id}/password-reset`)).body.error.code).toBe('NO_EMAIL');
  });

  it('signs out every device; signing in again still works', async () => {
    const u = await signUp();
    const second = await api().post('/api/v1/auth/login').send({ email: u.email, password: u.password });
    expect((await act(admins.ADMIN, `/users/${u.user.id}/sign-out`)).status).toBe(200);
    for (const cookie of [u.cookie, second.headers['set-cookie'] as unknown as string[]]) {
      expect((await api().post('/api/v1/auth/refresh').set('Cookie', cookie)).status).toBe(401);
    }
    expect((await api().post('/api/v1/auth/login').send({ email: u.email, password: u.password })).status).toBe(200);
  });
});

describe('suspension', () => {
  const expectPaused = (res: { status: number; body: { error?: { code: string } } }) => expect([res.status, res.body.error?.code]).toEqual([403, 'ACCOUNT_SUSPENDED']);

  const otpLogin = async () => {
    await invalidateCache('tour:otp:*');
    await api().post('/api/v1/auth/otp/send').send({ phone: PHONE });
    const code = /\b(\d{6})\b/.exec(texts().at(-1)!.body)![1];
    return api().post('/api/v1/auth/otp/verify').send({ phone: PHONE, code });
  };

  it('refuses password, phone code, Google and session renewal, then lets them back in', async () => {
    const before = env.GOOGLE_CLIENT_ID;
    (env as { GOOGLE_CLIENT_ID?: string }).GOOGLE_CLIENT_ID = 'test-client';
    try {
      const u = await signUp();
      const id = u.user.id as number;
      await prisma.user.update({ where: { id }, data: { phone: PHONE, phoneVerified: true } });
      google.payload = { sub: 'g-123', email: u.email, email_verified: true, name: 'Sourav' };
      expect((await suspend(id)).status).toBe(200);

      const login = await api().post('/api/v1/auth/login').send({ email: u.email, password: u.password });
      expectPaused(login);
      // A wrong password gets the usual answer, so a stranger can't learn that the account is paused
      expect((await api().post('/api/v1/auth/login').send({ email: u.email, password: 'wrong-wrong-1' })).body.error.code).toBe('INVALID_CREDENTIALS');
      expectPaused(await otpLogin());
      expectPaused(await api().post('/api/v1/auth/google').send({ idToken: 'x'.repeat(120) }));
      expect((await prisma.user.findUniqueOrThrow({ where: { id } })).googleId).toBeNull();
      expect((await api().post('/api/v1/auth/refresh').set('Cookie', u.cookie)).status).toBe(401);
      await prisma.user.update({ where: { id }, data: { googleId: 'g-123' } });
      expectPaused(await api().post('/api/v1/auth/google').send({ idToken: 'x'.repeat(120) }));

      expect((await act(admins.ADMIN, `/users/${id}/restore`)).status).toBe(200);
      expect((await api().post('/api/v1/auth/login').send({ email: u.email, password: u.password })).status).toBe(200);
      expect((await otpLogin()).status).toBe(200);
      expect((await api().post('/api/v1/auth/google').send({ idToken: 'x'.repeat(120) })).status).toBe(200);
      expect((await act(admins.ADMIN, `/users/${id}/restore`)).body.error.code).toBe('NOT_SUSPENDED');
    } finally {
      (env as { GOOGLE_CLIENT_ID?: string }).GOOGLE_CLIENT_ID = before;
    }
  });

  it('refuses a renewal even if a session was left over', async () => {
    const u = await signUp();
    await prisma.user.update({ where: { id: u.user.id }, data: { suspendedAt: new Date() } });
    expectPaused(await api().post('/api/v1/auth/refresh').set('Cookie', u.cookie));
  });

  it('ends by itself when the time is up', async () => {
    const u = await signUp();
    const id = u.user.id as number;
    const t0 = Date.now();
    const res = await suspend(id, '7d');
    expect(new Date(res.body.data.suspendedUntil).getTime() - t0).toBeGreaterThanOrEqual(7 * 86_400_000);
    const get = (path: string) => api().get(`/api/v1/admin${path}`).set(auth(admins.OWNER.token));
    expect((await get(`/users/${id}`)).body.data).toMatchObject({ status: 'suspended', suspension: { reason: REASON } });
    expect((await get('/users?status=suspended')).body.data.items.map((x: { id: number }) => x.id)).toEqual([id]);

    await prisma.user.update({ where: { id }, data: { suspendedUntil: new Date(Date.now() - 1000) } });
    expect((await api().post('/api/v1/auth/login').send({ email: u.email, password: u.password })).status).toBe(200);
    expect((await get(`/users/${id}`)).body.data).toMatchObject({ status: 'active', suspension: null });
    expect((await get('/users?status=suspended')).body.data.total).toBe(0);
  });

  it('emails a message only when asked, without the internal reason', async () => {
    const u = await signUp();
    expect((await suspend(u.user.id)).body.data.emailed).toBeNull();
    expect(mails).not.toHaveBeenCalled();
    expect((await suspend(u.user.id, '24h', { message: 'Please write to us <b>now</b>' })).body.data.emailed).toBe(true);
    const mail = mails.mock.calls[0][0];
    expect(mail.to).toBe(u.email);
    expect(mail.text).toContain('paused until');
    expect(mail.html).toContain('&lt;b&gt;now&lt;/b&gt;');
    expect(mail.text + mail.html).not.toContain('#182');

    // The suspension stands even if the email does not go out
    mails.mockRejectedValueOnce(new Error('provider down'));
    expect((await suspend(u.user.id, '24h', { message: 'Hello again' })).body.data).toMatchObject({ emailed: false });
  });

  it('does not touch SOS: an alert still works, signed out or with the old token', async () => {
    const u = await signUp();
    await api().post('/api/v1/contacts').set(auth(u.token)).send({ name: 'Aai', relation: 'Parent', phone: '9822012345' });
    await suspend(u.user.id);
    const alert = (key: string) => api().post('/api/v1/sos/alert').set('Idempotency-Key', key).send({ sessionId: key, lat: 18.5195, lng: 73.8553 });
    const out = await alert('11111111-1111-4111-8111-111111111111');
    expect(out.status).toBeLessThan(300);
    // Until the 15-minute token runs out, the server still texts their contacts
    const still = await alert('22222222-2222-4222-8222-222222222222').set(auth(u.token));
    expect(still.status).toBeLessThan(300);
    expect(texts().some((t) => t.to === '+919822012345')).toBe(true);
    expect(await prisma.emergencyContact.count({ where: { userId: u.user.id } })).toBe(1);
  });
});

describe('export', () => {
  it('has the agreed columns, the current filter and no contact details', async () => {
    const a = await signUp({ name: 'Riya, "R" Kulkarni' });
    const b = await signUp({ name: '=HYPERLINK("http://x")' });
    await prisma.user.update({ where: { id: a.user.id }, data: { phone: PHONE, language: 'mr' } });
    await prisma.emergencyContact.create({ data: { userId: a.user.id, name: 'Aai', relation: 'Mother', phone: '+919822012345', isPrimary: true } });
    const res = await act(admins.ADMIN, '/users/export');
    expect(res.headers['content-type']).toContain('text/csv');
    expect(res.headers['content-disposition']).toMatch(/pune-explorer-users-\d{4}-\d\d-\d\d\.csv/);
    const lines = res.text.replace(/^\uFEFF/, '').trim().split('\r\n');
    expect(lines[0]).toBe('Name,User ID,Joined,Last active,Language,Theme,Trips,Level,Safety set up,Status');
    expect(lines).toHaveLength(3);
    expect(lines[1]).toMatch(/^"'=HYPERLINK\(""http:\/\/x""\)",/);
    expect(lines[2]).toMatch(new RegExp(`^"Riya, ""R"" Kulkarni",${a.user.id},.*,mr,classic,0,1,Yes,Active$`));
    for (const secret of [a.email, b.email, '@', PHONE.slice(3), '9822012345', 'Aai']) expect(res.text).not.toContain(secret);

    const one = await act(admins.ADMIN, '/users/export', { reason: REASON, q: a.email });
    expect(one.text.trim().split('\r\n')).toHaveLength(2);
    const entry = await lastAudit();
    expect(entry).toMatchObject({ action: 'user.export', field: 'email', meta: { rows: 1, search: true } });
    expect(JSON.stringify(entry)).not.toContain(a.email);
  });

  it('pages through more accounts than one query reads', async () => {
    await prisma.user.createMany({ data: Array.from({ length: 1001 }, (_, i) => ({ name: `Person ${i}` })) });
    const res = await act(admins.ADMIN, '/users/export');
    expect(res.headers['x-row-count']).toBe('1001');
    expect(new Set(res.text.trim().split('\r\n').slice(1).map((l) => l.split(',')[1])).size).toBe(1001);
  });

  it('keeps spreadsheet formulas from running', () => {
    expect(['+1', '-1', '@x', '  =1', 'Asha'].map(csvCell)).toEqual(["'+1", "'-1", "'@x", "'  =1", 'Asha']);
    expect(csvCell(-5)).toBe('-5');
  });
});

describe('delete', () => {
  it('needs the matching user ID, erases the account and keeps the audit entry', async () => {
    const u = await signUp();
    const id = u.user.id as number;
    await prisma.sosEvent.create({ data: { userId: id, sessionId: 's1', idempotencyKey: `del-${Date.now()}`, lat: 18.5, lng: 73.8 } });
    expect((await act(admins.OWNER, `/users/${id}/delete`, { confirmId: id + 1, reason: REASON })).body.error.code).toBe('CONFIRM_MISMATCH');
    expect(await prisma.user.count({ where: { id } })).toBe(1);

    expect((await act(admins.OWNER, `/users/${id}/delete`, { confirmId: id, reason: REASON })).status).toBe(200);
    expect(await prisma.user.count({ where: { id } })).toBe(0);
    expect(await prisma.sosEvent.count()).toBe(0);
    expect(await lastAudit()).toMatchObject({ action: 'user.delete', targetId: String(id), reason: REASON });
    expect((await act(admins.OWNER, `/users/${id}/delete`, { confirmId: id, reason: REASON })).status).toBe(404);
  });
});
