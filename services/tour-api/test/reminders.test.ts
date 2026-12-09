import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../src/clients/email', () => ({ sendEmail: vi.fn(async () => undefined), emailProvider: () => 'test', maskEmail: (e: string) => e }));

import { sendEmail, type Email } from '../src/clients/email';
import { prisma } from '../src/lib/prisma';
import { seedCatalogue } from '../src/seed/run';
import { invalidateCache } from '../src/services/cacheService';
import { addDays } from '../src/v1/itinerary/time';
import { unsubscribeToken } from '../src/v1/notify/reminders.email';
import { forgetLocalClaims, remindersService } from '../src/v1/notify/reminders.service';
import { api, auth, resetUsers, signUp } from './helpers';

const mail = vi.mocked(sendEmail);
const sentTo = () => mail.mock.calls.map((c) => (c[0] as Email).to);

/** A user with Trip reminders on and the fort trip loaded into Day 1 (today). */
async function fortTripper(overrides: Record<string, unknown> = {}) {
  const u = await signUp(overrides);
  await prisma.user.update({ where: { id: u.user.id }, data: { tripReminders: true } });
  const routes = (await api().get('/api/v1/routes')).body.data;
  const fort = routes.find((r: { slug: string }) => r.slug === 'fort-day');
  const res = await api().post(`/api/v1/itinerary/from-route/${fort.id}`).set(auth(u.token)).send({});
  expect(res.status).toBe(201);
  return u;
}

describe('trip reminders', () => {
  beforeAll(async () => {
    await seedCatalogue();
    await invalidateCache('tour:*');
  });
  beforeEach(async () => {
    await resetUsers();
    await invalidateCache('remind:trip:*');
    forgetLocalClaims();
    mail.mockReset().mockResolvedValue(undefined);
  });

  it("emails today's stops with nearest help, the weak-signal note, 112 and a stop link", async () => {
    const u = await fortTripper({ name: 'Sourav Suman' });
    const r = await remindersService.sendTripReminders();
    expect(r).toEqual({ sent: 1, skipped: 0, failed: 0 });
    const m = mail.mock.calls[0][0] as Email;
    expect(m.to).toBe(u.email);
    expect(m.subject).toBe('Today: Sinhagad Fort, Rajgad Fort');
    expect(m.text).toContain('Good morning, Sourav.');
    expect(m.text).toMatch(/7:00 AM\s+Sinhagad Fort\n\s+Weak signal · .+ · \d+\.\d km/);
    expect(m.text).toContain('Signal is weak at both stops. Save offline help before you leave');
    expect(m.html).toContain('href="tel:112"');
    expect(m.html).toContain('#C8321C');
    const link = `/api/v1/notify/unsubscribe?u=${u.user.id}&t=${unsubscribeToken(u.user.id)}`;
    expect(m.text).toContain(link);
    expect(m.headers).toEqual({ 'List-Unsubscribe': expect.stringContaining(link), 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' });
  });

  it('sends each day once, even if the job runs again', async () => {
    await fortTripper();
    await remindersService.sendTripReminders();
    expect(await remindersService.sendTripReminders()).toEqual({ sent: 0, skipped: 1, failed: 0 });
    expect(mail).toHaveBeenCalledTimes(1);
  });

  it('retries one that failed, on the next run', async () => {
    await fortTripper();
    mail.mockRejectedValueOnce(new Error('provider down'));
    expect(await remindersService.sendTripReminders()).toEqual({ sent: 0, skipped: 0, failed: 1 });
    expect(await remindersService.sendTripReminders()).toEqual({ sent: 1, skipped: 0, failed: 0 });
  });

  it('skips reminders off, no email, all stops done, and days not dated today', async () => {
    const off = await fortTripper();
    await prisma.user.update({ where: { id: off.user.id }, data: { tripReminders: false } });
    const noEmail = await fortTripper();
    await prisma.user.update({ where: { id: noEmail.user.id }, data: { email: null } });
    const done = await fortTripper();
    await prisma.itineraryStop.updateMany({ where: { itineraryDay: { userId: done.user.id } }, data: { done: true } });
    const due = await fortTripper();

    await remindersService.sendTripReminders();
    expect(sentTo()).toEqual([due.email]);

    // Tomorrow is Day 2, which is empty for everyone
    mail.mockClear();
    await remindersService.sendTripReminders(addDays(new Date(), 1));
    expect(mail).not.toHaveBeenCalled();
  });

  it('leaves out stops already done, and escapes names', async () => {
    const u = await fortTripper({ name: '<b>Asha</b> Patil' });
    const first = await prisma.itineraryStop.findFirstOrThrow({ where: { itineraryDay: { userId: u.user.id } }, orderBy: { order: 'asc' } });
    await prisma.itineraryStop.update({ where: { id: first.id }, data: { done: true } });
    await remindersService.sendTripReminders();
    const m = mail.mock.calls[0][0] as Email;
    expect(m.subject).toBe('Today: Rajgad Fort');
    expect(m.text).toContain('Your day: 1 stop');
    expect(m.text).toContain('Signal is weak at Rajgad Fort.');
    expect(m.html).toContain('&lt;b&gt;Asha&lt;/b&gt;');
    expect(m.html).not.toContain('<b>Asha</b>');
  });
});

describe('stop trip reminders link', () => {
  beforeEach(resetUsers);
  const url = (id: number, t = unsubscribeToken(id)) => `/api/v1/notify/unsubscribe?u=${id}&t=${t}`;
  const reminders = async (id: number) => (await prisma.user.findUniqueOrThrow({ where: { id } })).tripReminders;

  it('opening the link only asks; the button (or one-click) turns reminders off', async () => {
    const u = await signUp();
    await prisma.user.update({ where: { id: u.user.id }, data: { tripReminders: true } });

    const ask = await api().get(url(u.user.id));
    expect(ask.status).toBe(200);
    expect(ask.type).toBe('text/html');
    expect(ask.text).toContain('<form method="post"');
    expect(await reminders(u.user.id)).toBe(true);

    const off = await api().post(url(u.user.id)).type('form').send('List-Unsubscribe=One-Click');
    expect(off.status).toBe(200);
    expect(off.text).toContain('Trip reminders are off');
    expect(await reminders(u.user.id)).toBe(false);
  });

  it("refuses another person's link or a made-up token", async () => {
    const a = await signUp();
    const b = await signUp();
    await prisma.user.updateMany({ data: { tripReminders: true } });
    expect((await api().post(url(b.user.id, unsubscribeToken(a.user.id)))).status).toBe(400);
    expect((await api().post(url(a.user.id, 'x'.repeat(43)))).status).toBe(400);
    expect((await api().get('/api/v1/notify/unsubscribe?u=abc&t=1')).status).toBe(400);
    expect(await reminders(a.user.id)).toBe(true);
    expect(await reminders(b.user.id)).toBe(true);
  });
});
