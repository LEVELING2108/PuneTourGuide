/**
 * Light traffic counting for the admin console: requests, errors and response times per route
 * pattern and hour, web vs Android, and unique visitors per day. Kept in Redis for 32 days.
 *
 * Privacy: routes are counted by their pattern from the code (`/api/v1/places/:id`), never the real
 * URL; no IP address or user id is stored. Visitors are a HyperLogLog of a hash of IP + browser
 * with a salt that changes every day, so a visitor can't be followed from one day to the next and
 * nothing can be turned back into an address.
 */
import crypto from 'crypto';
import type { NextFunction, Request, Response } from 'express';
import { env } from '../../config/env';
import { puneDay } from '../../lib/googleBudget';
import type Redis from 'ioredis';
import { sharedRedis } from '../../services/cacheService';

const PREFIX = env.isTest ? 'tour:test:traffic' : 'tour:traffic';
const TTL_SECONDS = 32 * 24 * 3600;
/** Response-time buckets in ms; the last bucket is everything slower. */
export const LATENCY_BUCKETS = [25, 50, 100, 250, 500, 1000, 2500, 5000] as const;
const HOUR_MS = 3600_000;

/** Not counted: health checks (load balancer, uptime monitors) and the admin console itself. */
let salt: { day: string; value: string } | null = null;

const SKIP = [/^\/api\/v1\/health(\/|$)/, /^\/api\/v1\/admin(\/|$)/];

// The app's tests keep the shared cache in memory; the traffic tests hand in their own Redis
let testRedis: Redis | null = null;
export const setTrafficRedisForTests = (r: Redis | null) => {
  testRedis = r;
  salt = null;
};
const client = () => testRedis ?? sharedRedis();

const hourKey = (ms: number) => `${PREFIX}:h:${new Date(ms).toISOString().slice(0, 13)}`;
const visitorsKey = (day: string) => `${PREFIX}:v:${day}`;

/** The route pattern Express matched, e.g. "GET /api/v1/places/:id". Bounded: it comes from the code. */
export function routeLabel(req: Request, status: number): string {
  const route = (req as Request & { route?: { path?: unknown } }).route;
  if (route && typeof route.path === 'string') return `${req.method} ${req.baseUrl}${route.path}`;
  return `${req.method} ${status === 404 ? '(not found)' : '(other)'}`;
}

export const bucketFor = (ms: number) => {
  const i = LATENCY_BUCKETS.findIndex((b) => ms <= b);
  return i === -1 ? LATENCY_BUCKETS.length : i;
};


/** Today's salt, the same on every instance (first one to ask creates it). */
async function daySalt(day: string): Promise<string | null> {
  if (salt?.day === day) return salt.value;
  const redis = client();
  if (!redis) return null;
  const key = `${PREFIX}:salt:${day}`;
  await redis.set(key, crypto.randomBytes(16).toString('hex'), 'EX', 2 * 24 * 3600, 'NX');
  const value = await redis.get(key);
  if (!value) return null;
  salt = { day, value };
  return value;
}

async function record(req: Request, status: number, ms: number, at: number) {
  const redis = client();
  if (!redis) return;
  const route = routeLabel(req, status);
  const h = hourKey(at);
  const m = redis.multi();
  m.hincrby(h, `n|${route}`, 1);
  m.hincrby(h, `ms|${route}`, Math.round(ms));
  m.hincrby(h, `b${bucketFor(ms)}|${route}`, 1);
  if (status >= 500) m.hincrby(h, `e5|${route}`, 1);
  else if (status >= 400) m.hincrby(h, `e4|${route}`, 1);
  m.hincrby(h, `c|${req.get('X-Client') === 'native' ? 'android' : 'web'}`, 1);
  m.expire(h, TTL_SECONDS);
  const day = puneDay(new Date(at));
  const s = await daySalt(day);
  if (s) {
    const visitor = crypto.createHash('sha256').update(`${s}|${req.ip ?? ''}|${req.get('user-agent') ?? ''}`).digest('base64url');
    m.pfadd(visitorsKey(day), visitor);
    m.expire(visitorsKey(day), TTL_SECONDS);
  }
  await m.exec();
}

/** Mount before the API routers. Counting never delays or breaks a request. */
export const trafficCounter = (req: Request, res: Response, next: NextFunction) => {
  const path = req.originalUrl.split('?')[0];
  if (!path.startsWith('/api/') || SKIP.some((r) => r.test(path))) return next();
  const started = performance.now();
  res.on('finish', () => {
    const at = Date.now();
    record(req, res.statusCode, performance.now() - started, at).catch(() => undefined);
  });
  next();
};

// ── Reading ─────────────────────────────────────────────────────

export type TrafficRange = '24h' | '7d' | '30d';
const HOURS: Record<TrafficRange, number> = { '24h': 24, '7d': 24 * 7, '30d': 24 * 30 };

type RouteStats = { requests: number; clientErrors: number; serverErrors: number; msSum: number; buckets: number[] };
const emptyRoute = (): RouteStats => ({ requests: 0, clientErrors: 0, serverErrors: 0, msSum: 0, buckets: Array(LATENCY_BUCKETS.length + 1).fill(0) });

/** Upper bound of the bucket holding the given share of requests; null when there are none. */
export function percentile(buckets: number[], share: number): number | null {
  const total = buckets.reduce((a, b) => a + b, 0);
  if (!total) return null;
  let seen = 0;
  for (let i = 0; i < buckets.length; i += 1) {
    seen += buckets[i];
    if (seen >= share * total) return LATENCY_BUCKETS[i] ?? LATENCY_BUCKETS[LATENCY_BUCKETS.length - 1] * 2;
  }
  return null;
}

const routeView = (route: string, s: RouteStats) => ({
  route,
  requests: s.requests,
  clientErrors: s.clientErrors,
  serverErrors: s.serverErrors,
  avgMs: s.requests ? Math.round(s.msSum / s.requests) : null,
  p95Ms: percentile(s.buckets, 0.95),
});

export async function readTraffic(range: TrafficRange, now = Date.now()) {
  const redis = client();
  const hours = HOURS[range];
  const firstHour = Math.floor(now / HOUR_MS) * HOUR_MS - (hours - 1) * HOUR_MS;
  const hourStarts = Array.from({ length: hours }, (_, i) => firstHour + i * HOUR_MS);
  // Hours are UTC, so they start at half past in Pune: from 00:00 to 00:30 the current hour began
  // yesterday, and today has to be added by itself
  const days = [...new Set([...hourStarts, now].map((h) => puneDay(new Date(h))))];
  if (!redis) return { recording: false as const, range };

  const p = redis.pipeline();
  hourStarts.forEach((h) => p.hgetall(hourKey(h)));
  days.forEach((d) => p.pfcount(visitorsKey(d)));
  const results = (await p.exec()) ?? [];

  const routes = new Map<string, RouteStats>();
  const all = emptyRoute();
  const byClient = { web: 0, android: 0 };
  const series = new Map<string, { requests: number; clientErrors: number; serverErrors: number }>();

  hourStarts.forEach((h, i) => {
    const hash = (results[i]?.[1] ?? {}) as Record<string, string>;
    // Hourly points for 24 hours, daily (Pune days) otherwise
    const point = range === '24h' ? new Date(h).toISOString() : puneDay(new Date(h));
    const s = series.get(point) ?? { requests: 0, clientErrors: 0, serverErrors: 0 };
    for (const [field, raw] of Object.entries(hash)) {
      const value = Number(raw);
      const bar = field.indexOf('|');
      const kind = field.slice(0, bar);
      const name = field.slice(bar + 1);
      if (kind === 'c') {
        if (name === 'web' || name === 'android') byClient[name] += value;
        continue;
      }
      const r = routes.get(name) ?? emptyRoute();
      routes.set(name, r);
      if (kind === 'n') {
        r.requests += value;
        all.requests += value;
        s.requests += value;
      } else if (kind === 'ms') {
        r.msSum += value;
        all.msSum += value;
      } else if (kind === 'e4') {
        r.clientErrors += value;
        all.clientErrors += value;
        s.clientErrors += value;
      } else if (kind === 'e5') {
        r.serverErrors += value;
        all.serverErrors += value;
        s.serverErrors += value;
      } else if (kind.startsWith('b')) {
        const b = Number(kind.slice(1));
        if (Number.isInteger(b) && b >= 0 && b < r.buckets.length) {
          r.buckets[b] += value;
          all.buckets[b] += value;
        }
      }
    }
    series.set(point, s);
  });

  const list = [...routes.entries()].map(([route, s]) => routeView(route, s));
  return {
    recording: true as const,
    range,
    totals: {
      requests: all.requests,
      clientErrors: all.clientErrors,
      serverErrors: all.serverErrors,
      // Server errors are ours; 4xx are mostly people (wrong password, expired link)
      serverErrorRate: all.requests ? all.serverErrors / all.requests : 0,
      avgMs: all.requests ? Math.round(all.msSum / all.requests) : null,
      p50Ms: percentile(all.buckets, 0.5),
      p95Ms: percentile(all.buckets, 0.95),
    },
    byClient,
    series: [...series.entries()].map(([at, s]) => ({ at, ...s })),
    visitors: days.map((day, i) => ({ day, count: Number(results[hourStarts.length + i]?.[1] ?? 0) })),
    topRoutes: [...list].sort((a, b) => b.requests - a.requests).slice(0, 10),
    slowRoutes: list
      .filter((r) => r.requests >= 20 && r.p95Ms !== null)
      .sort((a, b) => (b.p95Ms ?? 0) - (a.p95Ms ?? 0))
      .slice(0, 5),
  };
}
