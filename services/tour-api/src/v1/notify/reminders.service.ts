import { maskEmail, sendEmail } from '../../clients/email';
import { env } from '../../config/env';
import { errText, logger } from '../../lib/logger';
import { sharedRedis } from '../../services/cacheService';
import { puneToday } from '../itinerary/time';
import { tripReminderEmail } from './reminders.email';
import { remindersRepo } from './reminders.repository';

const PAGE = 200;
/** Keep under the email provider's rate limit (Resend: a few requests a second). */
const GAP_MS = env.isTest ? 0 : 600;
const CLAIM_TTL_S = 2 * 24 * 3600;

// Without Redis (local dev): one process, so remembering here is enough
const claimedHere = new Set<string>();
/** Tests reuse day ids after a reset; forget what this process claimed. */
export const forgetLocalClaims = () => claimedHere.clear();

/** Claim "this day's reminder for this date" once across every API / worker instance. */
async function claim(key: string) {
  const redis = sharedRedis();
  if (redis) {
    try {
      return (await redis.set(key, '1', 'EX', CLAIM_TTL_S, 'NX')) === 'OK';
    } catch {
      /* Redis hiccup: fall back to this process */
    }
  }
  if (claimedHere.has(key)) return false;
  claimedHere.add(key);
  return true;
}

async function release(key: string) {
  claimedHere.delete(key);
  await sharedRedis()?.del(key).catch(() => 0);
}

export const remindersService = {
  /**
   * Trip reminders (8 AM Pune): one email per plan day dated today that still has stops to do,
   * for people with Trip reminders on and an email. Safe to run twice: each day is claimed once.
   * A failed send is released, so a retry of the job tries it again.
   */
  async sendTripReminders(now = new Date()) {
    const date = puneToday(now);
    const ymd = date.toISOString().slice(0, 10);
    const result = { sent: 0, skipped: 0, failed: 0 };
    let after = 0;
    for (;;) {
      const page = await remindersRepo.dueDays(date, after, PAGE);
      for (const day of page) {
        after = day.id;
        const user = day.user;
        if (!user?.email || !day.stops.some((s) => !s.done)) continue;
        const key = `remind:trip:${day.id}:${ymd}`;
        if (!(await claim(key))) {
          result.skipped++;
          continue;
        }
        try {
          await sendEmail(tripReminderEmail({ ...day, user }));
          result.sent++;
        } catch (err) {
          result.failed++;
          await release(key);
          logger.warn({ to: maskEmail(user.email), err: errText(err) }, 'trip reminder not sent');
        }
        if (GAP_MS) await new Promise((r) => setTimeout(r, GAP_MS));
      }
      if (page.length < PAGE) break;
    }
    logger.info({ date: ymd, ...result }, 'trip reminders');
    return result;
  },

  turnOff: (userId: number) => remindersRepo.turnOff(userId),
};
