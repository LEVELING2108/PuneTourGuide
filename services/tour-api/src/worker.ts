/**
 * Dedicated background worker (SMS delivery, 8 AM trip reminders). At scale, run this as its own process and set
 * RUN_WORKERS=false on the API instances:  npm run worker -w services/tour-api
 */
import './instrument';
import { logger } from './lib/logger';
import { flushSentry } from './lib/sentry';
import { prisma } from './lib/prisma';
import { closeCache } from './services/cacheService';
import { closeReminders, startReminders } from './v1/notify/reminders.queue';
import { closeSmsQueue, startSmsWorker } from './v1/notify/sms.queue';

startSmsWorker();
void startReminders();
logger.info('sms + trip reminder workers started');

const stop = async () => {
  await Promise.allSettled([closeSmsQueue(), closeReminders(), prisma.$disconnect(), closeCache(), flushSentry()]);
  process.exit(0);
};
process.on('SIGTERM', stop);
process.on('SIGINT', stop);
