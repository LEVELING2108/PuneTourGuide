import { Queue, Worker } from 'bullmq';
import IORedis from 'ioredis';
import { env } from '../../config/env';
import { errText, logger } from '../../lib/logger';
import { runDailyStats } from './dailyStats.service';

const QUEUE = 'admin-jobs';
/** 00:30 in Pune: yesterday is over. BullMQ keeps one schedule in Redis however many instances start it. */
export const DAILY_STATS_CRON = { pattern: '30 0 * * *', tz: 'Asia/Kolkata' };

let conn: IORedis | null = null;
let queue: Queue | null = null;
let worker: Worker | null = null;

/** Schedule the nightly admin chart totals and run them in this process (API by default, or `npm run worker`). */
export async function startAdminJobs() {
  if (env.isTest || worker) return;
  conn ??= new IORedis(env.REDIS_URL, { maxRetriesPerRequest: null });
  conn.on('error', () => undefined);
  queue = new Queue(QUEUE, { connection: conn });
  worker = new Worker(
    QUEUE,
    async () => {
      await runDailyStats();
    },
    { connection: conn, concurrency: 1 }
  );
  worker.on('error', () => undefined);
  try {
    await queue.upsertJobScheduler('daily-stats', DAILY_STATS_CRON, {
      name: 'daily-stats',
      opts: { attempts: 3, backoff: { type: 'exponential', delay: 60_000 }, removeOnComplete: 20, removeOnFail: 20 },
    });
  } catch (err) {
    logger.error({ err: errText(err) }, 'daily stats not scheduled');
  }
}

export async function closeAdminJobs() {
  await Promise.allSettled([worker?.close(), queue?.close()]);
  conn?.disconnect();
}
