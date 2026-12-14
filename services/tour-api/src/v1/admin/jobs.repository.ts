import type { JobStatus } from '@prisma/client';
import { prisma } from '../../lib/prisma';

/** Nightly job runs (no personal data). */
export const jobRunsRepo = {
  start: (job: string) => prisma.jobRun.create({ data: { job } }),
  finish: (id: number, data: { status: JobStatus; rows?: number | null; note?: string | null; log: string }) =>
    prisma.jobRun.update({ where: { id }, data: { ...data, finishedAt: new Date() } }),
  byId: (id: number) => prisma.jobRun.findUnique({ where: { id } }),
  recent: (take = 30) =>
    prisma.jobRun.findMany({
      orderBy: { startedAt: 'desc' },
      take,
      select: { id: true, job: true, startedAt: true, finishedAt: true, status: true, rows: true, note: true },
    }),
  /** Newest run of each job. */
  latestPerJob: () =>
    prisma.jobRun.findMany({
      distinct: ['job'],
      orderBy: [{ job: 'asc' }, { startedAt: 'desc' }],
      select: { id: true, job: true, startedAt: true, finishedAt: true, status: true, rows: true, note: true },
    }),
  failedSince: (since: Date) => prisma.jobRun.count({ where: { status: 'FAILED', startedAt: { gte: since } } }),
};
