import { Queue, Worker } from 'bullmq';
import IORedis from 'ioredis';
import { env } from '../../config/env';
import { errText, logger } from '../../lib/logger';
import { remindersService } from './reminders.service';

const QUEUE = 'reminders';
/** Every day at 8:00 in Pune. BullMQ keeps one schedule in Redis however many instances start it. */
export const TRIP_REMINDER_CRON = { pattern: '0 8 * * *', tz: 'Asia/Kolkata' };

let conn: IORedis | null = null;
let queue: Queue | null = null;
let worker: Worker | null = null;

/** Schedule the 8 AM trip reminders and run them in this process (API by default, or `npm run worker`). */
export async function startReminders() {
  if (env.isTest || worker) return;
  conn ??= new IORedis(env.REDIS_URL, { maxRetriesPerRequest: null });
  conn.on('error', () => undefined);
  queue = new Queue(QUEUE, { connection: conn });
  worker = new Worker(
    QUEUE,
    async () => {
      const r = await remindersService.sendTripReminders();
      // Retry later for the ones that failed (the ones sent are never sent again)
      if (r.failed) throw new Error(`${r.failed} trip reminders not sent`);
    },
    { connection: conn, concurrency: 1 }
  );
  worker.on('error', () => undefined);
  try {
    await queue.upsertJobScheduler('trip-reminders', TRIP_REMINDER_CRON, {
      name: 'trip-reminders',
      opts: { attempts: 3, backoff: { type: 'exponential', delay: 60_000 }, removeOnComplete: 50, removeOnFail: 50 },
    });
  } catch (err) {
    logger.error({ err: errText(err) }, 'trip reminders not scheduled');
  }
}

export async function closeReminders() {
  await Promise.allSettled([worker?.close(), queue?.close()]);
  conn?.disconnect();
}
