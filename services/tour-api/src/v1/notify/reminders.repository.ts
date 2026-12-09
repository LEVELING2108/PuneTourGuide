import { prisma } from '../../lib/prisma';

const dueSelect = {
  id: true,
  date: true,
  user: { select: { id: true, name: true, email: true } },
  stops: {
    orderBy: { order: 'asc' as const },
    select: {
      time: true,
      name: true,
      done: true,
      place: { select: { name: true, weakSignal: true, nearestHospitalName: true, nearestHospitalKm: true } },
    },
  },
};

type DueRow = Awaited<ReturnType<typeof remindersRepo.dueDays>>[number];
/** A due day with its owner (the query only returns days that have one). */
export type DueDay = Omit<DueRow, 'user'> & { user: NonNullable<DueRow['user']> };

export const remindersRepo = {
  /**
   * Plan days dated `date` with a stop still to do, for people with Trip reminders on and an email.
   * In pages of `take`, by day id, so a big morning never loads everyone at once.
   */
  dueDays: (date: Date, afterId: number, take: number) =>
    prisma.itineraryDay.findMany({
      where: { id: { gt: afterId }, date, user: { tripReminders: true, email: { not: null } }, stops: { some: { done: false } } },
      orderBy: { id: 'asc' },
      take,
      select: dueSelect,
    }),

  /** "Stop trip reminders" from the email. True when the user exists. */
  async turnOff(userId: number) {
    const { count } = await prisma.user.updateMany({ where: { id: userId }, data: { tripReminders: false } });
    return count === 1;
  },
};
