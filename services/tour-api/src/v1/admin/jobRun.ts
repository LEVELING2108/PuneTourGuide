/**
 * Wrap a nightly job so each run is one JobRun row (the admin System page reads them).
 *   await withJobRun('help-refresh', async (log) => { ...; log('2,612 rows'); return { rows: 2612 }; });
 * Return { partial: true } when some work was skipped, so the run shows as Partial.
 * Log lines must never hold personal data: counts and step names only.
 */
import { errText, logger } from '../../lib/logger';
import { jobRunsRepo } from './jobs.repository';

export type JobResult = { rows?: number; note?: string; partial?: boolean } | void;
export type JobLog = (line: string) => void;

const MAX_LINES = 200;

export async function withJobRun<T extends JobResult>(job: string, fn: (log: JobLog) => Promise<T>): Promise<T> {
  const lines: string[] = [];
  const log: JobLog = (line) => {
    lines.push(`${new Date().toISOString().slice(11, 19)} ${line}`);
    if (lines.length > MAX_LINES) lines.shift();
  };
  // Recording the run must never stop the job itself (e.g. the table is missing on an old database)
  const run = await jobRunsRepo.start(job).catch((err) => {
    logger.warn({ err: errText(err), job }, 'job run not recorded');
    return null;
  });
  const finish = (data: Parameters<typeof jobRunsRepo.finish>[1]) =>
    run ? jobRunsRepo.finish(run.id, data).catch((err) => logger.warn({ err: errText(err), job }, 'job run not recorded')) : undefined;
  try {
    const result = await fn(log);
    const r = (result || {}) as Exclude<JobResult, void>;
    await finish({ status: r.partial ? 'PARTIAL' : 'OK', rows: r.rows ?? null, note: r.note?.slice(0, 500) ?? null, log: lines.join('\n') });
    return result;
  } catch (err) {
    log(`failed: ${errText(err)}`);
    await finish({ status: 'FAILED', log: lines.join('\n') });
    throw err;
  }
}
