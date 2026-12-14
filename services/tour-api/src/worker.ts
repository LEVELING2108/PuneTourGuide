/**
 * Dedicated background worker (SMS delivery, 8 AM trip reminders, nightly admin chart totals). At scale, run this as its own process and set
 * RUN_WORKERS=false on the API instances:  npm run worker -w services/tour-api
 */
import './instrument';
import { logger } from './lib/logger';
import { flushSentry } from './lib/sentry';
import { prisma } from './lib/prisma';
import { closeCache } from './services/cacheService';
import { closeReminders, startReminders } from './v1/notify/reminders.queue';
import { closeSmsQueue, startSmsWorker } from './v1/notify/sms.queue';
import { closeAdminJobs, startAdminJobs } from './v1/admin/adminJobs.queue';

startSmsWorker();
void startReminders();
void startAdminJobs();
logger.info('sms, trip reminder and admin stats workers started');

const stop = async () => {
  await Promise.allSettled([closeSmsQueue(), closeReminders(), closeAdminJobs(), prisma.$disconnect(), closeCache(), flushSentry()]);
  process.exit(0);
};
process.on('SIGTERM', stop);
process.on('SIGINT', stop);
