/* Wrap every cron job so each run writes one JobRun row (the System page's "Scheduled jobs" panel reads them).
 *   await withJobRun("help-points-refresh", async (log) => { ...; log("2,612 rows"); return { rows: 2612 }; });
 * Return { partial: true } when some work was skipped (e.g. Overpass 429s) so the run shows as Partial. */
import { prisma } from "../db";

type Result = { rows?: number; note?: string; partial?: boolean } | void;

export async function withJobRun(job: string, fn: (log: (line: string) => void) => Promise<Result>) {
  const lines: string[] = [];
  const log = (line: string) => {
    lines.push(`${new Date().toISOString().slice(11, 19)} ${line}`);
    if (lines.length > 200) lines.shift();
  };
  const run = await prisma.jobRun.create({ data: { job } });
  try {
    const r = (await fn(log)) || {};
    await prisma.jobRun.update({
      where: { id: run.id },
      data: { finishedAt: new Date(), status: r.partial ? "PARTIAL" : "OK", rows: r.rows, note: r.note, log: lines.join("\n") },
    });
  } catch (err) {
    log(`failed: ${err instanceof Error ? err.message : String(err)}`);
    await prisma.jobRun.update({ where: { id: run.id }, data: { finishedAt: new Date(), status: "FAILED", log: lines.join("\n") } });
    throw err;
  }
}
