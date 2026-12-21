/**
 * Read-only data for the admin console pages (ADMIN.md §4 and §6). Everything here is counts,
 * masked contact details and times. Never positions, emergency contacts or medical details;
 * guardAdminResponses blocks a response that tries.
 */
import os from 'os';
import type { Prisma } from '@prisma/client';
import { uptimeMonitors } from '../../clients/uptimeRobot';
import { emailProvider } from '../../clients/email';
import { smsProvider } from '../../clients/sms';
import { env } from '../../config/env';
import { notFound } from '../../lib/errors';
import { googleUsageToday, puneDay } from '../../lib/googleBudget';
import { levelFor } from '../../lib/levels';
import { toE164 } from '../../lib/phone';
import { isSuspended, suspendedWhere } from '../users/suspension';
import { sharedRedis } from '../../services/cacheService';
import { countsFor, puneDayRange } from './dailyStats.service';
import { jobRunsRepo } from './jobs.repository';
import { maskEmail, maskPhone } from './permissions';
import { adminUsersDataRepo, auditReadRepo, safetyRepo, statsRepo, systemRepo, type Range, type UserListRow } from './stats.repository';
import { readTraffic, type TrafficRange } from './traffic';

const HOUR = 3600_000;
const DAY = 24 * HOUR;
const RANGE_MS: Record<TrafficRange, number> = { '24h': DAY, '7d': 7 * DAY, '30d': 30 * DAY };

const startedAt = Date.now();

/** "Riya Kulkarni" → "Riya K." for pages any role can see (Safety, Overview). */
export const shortName = (name: string | null | undefined) => {
  const parts = (name ?? '').trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return 'Someone';
  return parts.length === 1 ? parts[0] : `${parts[0]} ${parts[parts.length - 1][0]}.`;
};

const methodsOf = (u: Pick<UserListRow, 'password' | 'phone' | 'googleId'>) =>
  [u.password ? 'email' : null, u.phone ? 'phone' : null, u.googleId ? 'google' : null].filter((m): m is string => !!m);

function userRow(u: UserListRow, lastActiveAt: Date | null) {
  return {
    id: u.id,
    name: u.name,
    email: u.email ? maskEmail(u.email) : null,
    phone: u.phone ? maskPhone(u.phone) : null,
    signIn: methodsOf(u),
    language: u.language,
    theme: u.theme,
    xp: u.xp,
    level: levelFor(u.xp).level,
    createdAt: u.createdAt,
    lastActiveAt,
    status: isSuspended(u) ? ('suspended' as const) : ('active' as const),
  };
}

export type UsersFilter = { q?: string; method?: 'email' | 'phone' | 'google'; language?: string; status?: 'suspended' };

/** The Users list's filters as a query; the CSV export uses the same one. */
export function usersWhere(params: UsersFilter): { where: Prisma.UserWhereInput; searchedBy: 'email' | 'phone' | null } {
  const and: Prisma.UserWhereInput[] = [];
  let searchedBy: 'email' | 'phone' | null = null;
  const q = params.q?.trim();
  if (q) {
    const phone = /^[+\d][\d\s-]{6,}$/.test(q) ? toE164(q) : null;
    if (/^\d{1,9}$/.test(q)) and.push({ OR: [{ id: Number(q) }, { name: { contains: q, mode: 'insensitive' } }] });
    else if (q.includes('@')) {
      and.push({ email: q.toLowerCase() });
      searchedBy = 'email';
    } else if (phone) {
      and.push({ phone });
      searchedBy = 'phone';
    } else and.push({ name: { contains: q, mode: 'insensitive' } });
  }
  if (params.method === 'email') and.push({ password: { not: null } });
  if (params.method === 'phone') and.push({ phone: { not: null } });
  if (params.method === 'google') and.push({ googleId: { not: null } });
  if (params.language) and.push({ language: params.language });
  if (params.status === 'suspended') and.push(suspendedWhere());
  return { where: and.length ? { AND: and } : {}, searchedBy };
}

const smsSummary = (rows: { kind: string; status: string; _count: { _all: number } }[]) => {
  const out: Record<string, { sent: number; failed: number; queued: number }> = {};
  for (const r of rows) {
    const k = (out[r.kind] ??= { sent: 0, failed: 0, queued: 0 });
    if (r.status === 'sent' || r.status === 'failed' || r.status === 'queued') k[r.status] += r._count._all;
  }
  return out;
};

async function timed(fn: () => Promise<unknown>, ms = 3000): Promise<{ up: boolean; ms: number }> {
  const t0 = performance.now();
  try {
    await Promise.race([fn(), new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), ms))]);
    return { up: true, ms: Math.round(performance.now() - t0) };
  } catch {
    return { up: false, ms: Math.round(performance.now() - t0) };
  }
}

/** Database, Redis and the SOS service, each with its response time. */
export async function serviceChecks() {
  const [database, redis, safety] = await Promise.all([
    timed(() => systemRepo.pingDb()),
    timed(async () => {
      const r = sharedRedis();
      if (!r) throw new Error('not connected');
      await r.ping();
    }),
    timed(async () => {
      const res = await fetch(`${env.SAFETY_SERVICE_URL.replace(/\/$/, '')}/health`, { signal: AbortSignal.timeout(3000) });
      if (!res.ok) throw new Error(String(res.status));
    }),
  ]);
  return { database, redis, safety };
}

type Attention = { kind: string; severity: 'warning' | 'info'; title: string; detail: string };

async function needsAttention(checks: Awaited<ReturnType<typeof serviceChecks>>, placesMissingMarathi: number): Promise<Attention[]> {
  const day: Range = { from: new Date(Date.now() - DAY), to: new Date() };
  const [failedJobs, sms, google] = await Promise.all([jobRunsRepo.failedSince(day.from), statsRepo.smsByStatus(day), googleUsageToday()]);
  const items: Attention[] = [];
  if (!checks.safety.up) items.push({ kind: 'service', severity: 'warning', title: 'SOS service not answering', detail: 'Live tracking links may not open. The phone still dials 112 and texts contacts by itself.' });
  if (!checks.redis.up) items.push({ kind: 'service', severity: 'warning', title: 'Redis not connected', detail: 'Rate limits and caches fall back to each instance; traffic counting is paused.' });
  if (failedJobs) items.push({ kind: 'jobs', severity: 'warning', title: `${failedJobs} nightly job run${failedJobs > 1 ? 's' : ''} failed`, detail: 'In the last 24 hours. See System for the log.' });
  const smsFailed = sms.filter((r) => r.status === 'failed').reduce((a, r) => a + r._count._all, 0);
  if (smsFailed) items.push({ kind: 'sms', severity: 'warning', title: `${smsFailed} text${smsFailed > 1 ? 's' : ''} not delivered`, detail: 'In the last 24 hours. See Safety for which kind.' });
  for (const g of google) {
    if (g.cap > 0 && g.used / g.cap >= 0.9) items.push({ kind: 'google', severity: 'info', title: `Google ${g.kind} budget ${Math.round((g.used / g.cap) * 100)}% used`, detail: `${g.used} of ${g.cap} today. Past the cap the app shows places without Google data.` });
  }
  if (placesMissingMarathi) items.push({ kind: 'data', severity: 'info', title: `${placesMissingMarathi} place${placesMissingMarathi > 1 ? 's' : ''} missing Marathi names`, detail: 'They show the Marathi category label instead.' });
  return items;
}

/** Charts: stored days plus today so far. */
async function dailySeries(days: number) {
  const todayName = puneDay();
  const first = puneDay(new Date(puneDayRange(todayName).from.getTime() - (days - 1) * DAY));
  const [stored, today] = await Promise.all([statsRepo.dailyStats(new Date(`${first}T00:00:00Z`)), countsFor(puneDayRange(todayName))]);
  const byDay = new Map(stored.map((s) => [s.day.toISOString().slice(0, 10), s]));
  return Array.from({ length: days }, (_, i) => {
    const day = puneDay(new Date(puneDayRange(first).from.getTime() + i * DAY));
    if (day === todayName) return { day, partial: true, ...today };
    const s = byDay.get(day);
    if (!s) return { day, missing: true };
    return {
      day,
      signups: s.signups,
      activeUsers: s.activeUsers,
      tripsStarted: s.tripsStarted,
      tripsFinished: s.tripsFinished,
      checkIns: s.checkIns,
      spotVisits: s.spotVisits,
      sosAlerts: s.sosAlerts,
      sosMarkedSafe: s.sosMarkedSafe,
      tripShares: s.tripShares,
      smsSent: s.smsSent,
      smsFailed: s.smsFailed,
    };
  });
}

export const dashboardService = {
  async overview(range: TrafficRange, days: number) {
    const now = Date.now();
    const current: Range = { from: new Date(now - RANGE_MS[range]), to: new Date(now) };
    const previous: Range = { from: new Date(now - 2 * RANGE_MS[range]), to: current.from };
    const [cur, prev, series, topPlaces, totals, languages, checks, traffic] = await Promise.all([
      countsFor(current),
      countsFor(previous),
      dailySeries(days),
      statsRepo.topPlaces(current),
      statsRepo.totals(),
      statsRepo.languages(),
      serviceChecks(),
      readTraffic(range, now),
    ]);
    return {
      range,
      kpis: {
        current: cur,
        // Sessions older than 30 days are deleted, so the 30 days before that can't be counted
        previous: { ...prev, activeUsers: range === '30d' ? null : prev.activeUsers },
      },
      series,
      topPlaces,
      totals,
      languages: languages.map((l) => ({ language: l.language, users: l._count._all })),
      services: checks,
      traffic: traffic.recording ? { requests: traffic.totals.requests, serverErrorRate: traffic.totals.serverErrorRate, p95Ms: traffic.totals.p95Ms, byClient: traffic.byClient } : null,
      needsAttention: await needsAttention(checks, totals.placesMissingMarathi),
    };
  },

  /**
   * Users list. `q` is a name (contains), a user id, an exact email or an exact phone number.
   * Looking someone up by email or phone is written to the audit log (field only, never the value).
   */
  async users(params: UsersFilter & { cursor?: number; limit: number }) {
    const { where, searchedBy } = usersWhere(params);

    const [rows, total] = await Promise.all([adminUsersDataRepo.list(where, params.limit + 1, params.cursor), adminUsersDataRepo.count(where)]);
    const page = rows.slice(0, params.limit);
    const active = await adminUsersDataRepo.lastActive(page.map((u) => u.id));
    return {
      items: page.map((u) => userRow(u, active.get(u.id) ?? null)),
      total,
      nextCursor: rows.length > params.limit ? page[page.length - 1].id : null,
      searchedBy,
    };
  },

  async user(id: number) {
    const u = await adminUsersDataRepo.byId(id);
    if (!u) throw notFound('USER_NOT_FOUND', 'No user with that id');
    const [active, activity, trips] = await Promise.all([adminUsersDataRepo.lastActive([id]), adminUsersDataRepo.activity(id), adminUsersDataRepo.recentTrips(id)]);
    const level = levelFor(u.xp);
    return {
      ...userRow(u, active.get(id) ?? null),
      levelName: level.levelName,
      suspension: isSuspended(u) ? { since: u.suspendedAt, until: u.suspendedUntil, reason: u.suspendReason } : null,
      activity,
      recentTrips: trips,
    };
  },

  async safety(days: number) {
    const now = Date.now();
    const range: Range = { from: new Date(now - days * DAY), to: new Date(now) };
    const [counts, sms, activeShares, sos, shares, series] = await Promise.all([
      countsFor(range),
      statsRepo.smsByStatus(range),
      safetyRepo.activeShares(),
      safetyRepo.recentSos(range.from),
      safetyRepo.recentShares(range.from),
      dailySeries(Math.min(days, 90)),
    ]);
    return {
      days,
      totals: {
        sosAlerts: counts.sosAlerts,
        sosMarkedSafe: counts.sosMarkedSafe,
        sosStillOpen: counts.sosAlerts - counts.sosMarkedSafe,
        tripShares: counts.tripShares,
        activeShares,
      },
      sms: smsSummary(sms),
      series: series.map((s) => ({ day: s.day, sosAlerts: 'sosAlerts' in s ? s.sosAlerts : null, tripShares: 'tripShares' in s ? s.tripShares : null })),
      recentSos: sos.map(sosView),
      recentShares: shares.map(shareView),
    };
  },

  async sosEvent(id: number) {
    const e = await safetyRepo.sosById(id);
    if (!e) throw notFound('SOS_NOT_FOUND', 'No SOS event with that id');
    const sms = await safetyRepo.smsStatusForUser(e.userId, ['sos', 'safe'], new Date(e.startedAt.getTime() - 60_000), new Date((e.cancelledAt ?? e.startedAt).getTime() + 30 * 60_000));
    return { ...sosView(e), texts: smsSummary(sms) };
  },

  async share(id: number) {
    const s = await safetyRepo.shareById(id);
    if (!s) throw notFound('SHARE_NOT_FOUND', 'No live share with that id');
    const sms = await safetyRepo.smsStatusByIds(s.smsLogIds);
    const texts = { sent: 0, failed: 0, queued: 0 };
    for (const r of sms) if (r.status in texts) texts[r.status as keyof typeof texts] += r._count._all;
    return { ...shareView(s), texts };
  },

  traffic: (range: TrafficRange) => readTraffic(range),

  async system() {
    const day: Range = { from: new Date(Date.now() - DAY), to: new Date() };
    const [checks, latestJobs, recentJobs, sms, google, monitors, traffic] = await Promise.all([
      serviceChecks(),
      jobRunsRepo.latestPerJob(),
      jobRunsRepo.recent(30),
      statsRepo.smsByStatus(day),
      googleUsageToday(),
      uptimeMonitors(),
      readTraffic('24h'),
    ]);
    const mem = process.memoryUsage();
    return {
      services: checks,
      sms: { provider: smsProvider(), last24h: smsSummary(sms) },
      email: { provider: emailProvider() },
      google,
      monitors,
      jobs: { latest: latestJobs, recent: recentJobs },
      traffic,
      process: {
        version: env.SENTRY_RELEASE ?? env.RENDER_GIT_COMMIT ?? 'dev',
        node: process.version,
        uptimeSeconds: Math.round((Date.now() - startedAt) / 1000),
        memoryMb: { rss: Math.round(mem.rss / 1048576), heapUsed: Math.round(mem.heapUsed / 1048576) },
        serverMemoryMb: { total: Math.round(os.totalmem() / 1048576), free: Math.round(os.freemem() / 1048576) },
        loadAverage: os.loadavg().map((n) => Math.round(n * 100) / 100),
      },
    };
  },

  async job(id: number) {
    const run = await jobRunsRepo.byId(id);
    if (!run) throw notFound('JOB_RUN_NOT_FOUND', 'No job run with that id');
    return run;
  },

  async audit(params: { adminId?: number; action?: string; targetType?: string; targetId?: string; from?: Date; to?: Date; cursor?: number; limit: number }) {
    const where: Prisma.AuditLogWhereInput = {
      ...(params.adminId ? { adminId: params.adminId } : {}),
      ...(params.action ? { action: { startsWith: params.action } } : {}),
      ...(params.targetType ? { targetType: params.targetType } : {}),
      ...(params.targetId ? { targetId: params.targetId } : {}),
      ...(params.from || params.to ? { at: { ...(params.from ? { gte: params.from } : {}), ...(params.to ? { lt: params.to } : {}) } } : {}),
    };
    const [rows, admins] = await Promise.all([auditReadRepo.list(where, params.limit + 1, params.cursor), auditReadRepo.admins()]);
    const page = rows.slice(0, params.limit);
    return { items: page, nextCursor: rows.length > params.limit ? page[page.length - 1].id : null, admins };
  },

  async auditEntry(id: number) {
    const row = await auditReadRepo.byId(id);
    if (!row) throw notFound('AUDIT_NOT_FOUND', 'No audit entry with that id');
    return row;
  },
};

type SosRow = NonNullable<Awaited<ReturnType<typeof safetyRepo.sosById>>>;
type ShareRow = NonNullable<Awaited<ReturnType<typeof safetyRepo.shareById>>>;

/** Time, outcome and how many contacts were texted. No position, no names of contacts. */
function sosView(e: SosRow) {
  return {
    id: e.id,
    at: e.startedAt,
    user: e.userId ? { id: e.userId, name: shortName(e.user?.name) } : null,
    contactsTexted: e.contactsAlerted,
    outcome: e.cancelledAt ? ('marked_safe' as const) : ('open' as const),
    markedSafeAt: e.cancelledAt,
    minutesToSafe: e.cancelledAt ? Math.round((e.cancelledAt.getTime() - e.startedAt.getTime()) / 60_000) : null,
  };
}

function shareView(s: ShareRow) {
  return {
    id: s.id,
    startedAt: s.startedAt,
    endedAt: s.endedAt,
    user: { id: s.userId, name: shortName(s.user?.name) },
    contactsTexted: s.contactsNotified,
    status: s.endedAt ? ('ended' as const) : s.startedAt.getTime() < Date.now() - DAY ? ('stale' as const) : ('live' as const),
    minutes: s.endedAt ? Math.round((s.endedAt.getTime() - s.startedAt.getTime()) / 60_000) : null,
  };
}
