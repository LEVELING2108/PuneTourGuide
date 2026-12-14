import { puneDay } from '../../lib/googleBudget';
import { withJobRun } from './jobRun';
import { statsRepo, type Range } from './stats.repository';

const DAY_MS = 24 * 3600_000;

/** Start and end of a Pune calendar day ("2026-12-14"). */
export const puneDayRange = (day: string): Range => {
  const from = new Date(`${day}T00:00:00+05:30`);
  return { from, to: new Date(from.getTime() + DAY_MS) };
};

/** The Pune days before today, newest last ("2026-12-13", …). */
export const pastPuneDays = (count: number, now = new Date()) => {
  const today = puneDayRange(puneDay(now)).from.getTime();
  return Array.from({ length: count }, (_, i) => puneDay(new Date(today - (count - i) * DAY_MS)));
};

const sumSms = (rows: { status: string; _count: { _all: number } }[], status: string) =>
  rows.filter((r) => r.status === status).reduce((a, r) => a + r._count._all, 0);

/** Every chart number for one range. Also used live for "today". */
export async function countsFor(r: Range) {
  const [signups, activeUsers, tripsStarted, tripsFinished, checkIns, spotVisits, sosAlerts, sosMarkedSafe, tripShares, sms] = await Promise.all([
    statsRepo.signups(r),
    statsRepo.activeUsers(r),
    statsRepo.tripsStarted(r),
    statsRepo.tripsFinished(r),
    statsRepo.checkIns(r),
    statsRepo.spotVisits(r),
    statsRepo.sosAlerts(r),
    statsRepo.sosMarkedSafe(r),
    statsRepo.tripShares(r),
    statsRepo.smsByStatus(r),
  ]);
  return {
    signups,
    activeUsers,
    tripsStarted,
    tripsFinished,
    checkIns,
    spotVisits,
    sosAlerts,
    sosMarkedSafe,
    tripShares,
    smsSent: sumSms(sms, 'sent'),
    smsFailed: sumSms(sms, 'failed'),
  };
}

/** Store one finished day. Safe to re-run. */
export async function computeDay(day: string) {
  const counts = await countsFor(puneDayRange(day));
  await statsRepo.upsertDailyStat(new Date(`${day}T00:00:00Z`), counts);
  return counts;
}

/**
 * Nightly, just after midnight in Pune: yesterday again (late texts settle) plus any of the last
 * `backfillDays` that are missing (first run, or a night the server was down).
 */
export function runDailyStats(backfillDays = 30, now = new Date()) {
  return withJobRun('daily-stats', async (log) => {
    const days = pastPuneDays(backfillDays, now);
    const have = new Set((await statsRepo.dailyStatDays(new Date(`${days[0]}T00:00:00Z`))).map((d) => d.day.toISOString().slice(0, 10)));
    const yesterday = days[days.length - 1];
    const todo = days.filter((d) => d === yesterday || !have.has(d));
    for (const d of todo) await computeDay(d);
    log(`computed ${todo.length} day(s), up to ${yesterday}`);
    return { rows: todo.length };
  });
}
