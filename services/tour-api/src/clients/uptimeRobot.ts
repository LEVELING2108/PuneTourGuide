/**
 * UptimeRobot monitors for the admin System page (read-only API key, UPTIMEROBOT_API_KEY).
 * Cached for 60 seconds per instance: the free plan allows 10 API requests a minute.
 */
import { env } from '../config/env';
import { errText, logger } from '../lib/logger';

export type Monitor = {
  name: string;
  url: string;
  status: 'up' | 'down' | 'paused' | 'pending';
  uptime: { day: number | null; week: number | null; month: number | null };
  responseMs: number | null;
};

export type MonitorsResult = { configured: false } | { configured: true; ok: true; monitors: Monitor[] } | { configured: true; ok: false };

const STATUS: Record<number, Monitor['status']> = { 0: 'paused', 1: 'pending', 2: 'up', 8: 'down', 9: 'down' };
const TTL_MS = 60_000;
let cache: { at: number; value: MonitorsResult } | null = null;

type RawMonitor = {
  friendly_name?: string;
  url?: string;
  status?: number;
  custom_uptime_ratio?: string;
  average_response_time?: string;
};

const num = (v: string | undefined) => {
  const n = Number(v);
  return v !== undefined && v !== '' && Number.isFinite(n) ? n : null;
};

export async function uptimeMonitors(now = Date.now()): Promise<MonitorsResult> {
  if (!env.UPTIMEROBOT_API_KEY) return { configured: false };
  if (cache && now - cache.at < TTL_MS) return cache.value;
  let value: MonitorsResult;
  try {
    const res = await fetch('https://api.uptimerobot.com/v2/getMonitors', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'Cache-Control': 'no-cache' },
      body: new URLSearchParams({ api_key: env.UPTIMEROBOT_API_KEY, format: 'json', custom_uptime_ratios: '1-7-30', response_times_average: '60' }),
      signal: AbortSignal.timeout(8000),
    });
    const body = (await res.json()) as { stat?: string; monitors?: RawMonitor[] };
    if (!res.ok || body.stat !== 'ok') throw new Error(`UptimeRobot answered ${res.status}`);
    value = {
      configured: true,
      ok: true,
      monitors: (body.monitors ?? []).map((m) => {
        const [day, week, month] = (m.custom_uptime_ratio ?? '').split('-');
        return {
          name: m.friendly_name ?? '',
          url: m.url ?? '',
          status: STATUS[m.status ?? 1] ?? 'pending',
          uptime: { day: num(day), week: num(week), month: num(month) },
          responseMs: num(m.average_response_time),
        };
      }),
    };
  } catch (err) {
    // Never log the key; the error text from fetch doesn't contain it
    logger.warn({ err: errText(err) }, 'uptime monitors unavailable');
    value = { configured: true, ok: false };
  }
  cache = { at: now, value };
  return value;
}

/** Test helper. */
export const resetUptimeCache = () => {
  cache = null;
};
