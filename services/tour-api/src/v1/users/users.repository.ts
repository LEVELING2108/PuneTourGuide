import type { Prisma } from '@prisma/client';
import { prisma } from '../../lib/prisma';

export const usersRepo = {
  /**
   * Erase an account (DPDP Act right to erasure; Google Play account deletion). Plans, saves, stamps,
   * contacts, medical info, photo, sessions and trip shares go with the user (onDelete: Cascade).
   * SOS events would otherwise be kept with their location, so they are removed here, and so are
   * pending login codes for the number. The SMS log keeps only masked numbers and loses the user link.
   * `also` runs in the same transaction (the admin console's audit entry).
   */
  deleteAccount: (userId: number, phone: string | null, also: Prisma.PrismaPromise<unknown>[] = []) =>
    prisma.$transaction([
      ...also,
      prisma.sosEvent.deleteMany({ where: { userId } }),
      ...(phone ? [prisma.otpCode.deleteMany({ where: { phone } })] : []),
      prisma.user.delete({ where: { id: userId } }),
    ]),
  findById: (id: number) => prisma.user.findUnique({ where: { id } }),
  findByEmail: (email: string) => prisma.user.findUnique({ where: { email } }),
  findByPhone: (phone: string) => prisma.user.findUnique({ where: { phone } }),
  findByGoogleId: (googleId: string) => prisma.user.findUnique({ where: { googleId } }),
  create: (data: Prisma.UserCreateInput) => prisma.user.create({ data }),
  update: (id: number, data: Prisma.UserUpdateInput) => prisma.user.update({ where: { id }, data }),

  async stats(userId: number) {
    // Visited = every stamped place (plan ticks and "Mark as visited") plus ticked legacy stops with no catalogue place
    const [stamps, saved, legacy] = await Promise.all([
      prisma.stamp.count({ where: { userId } }),
      prisma.userSavedPlace.count({ where: { userId } }),
      prisma.itineraryStop.findMany({
        where: { done: true, placeId: null, itineraryDay: { userId } },
        select: { name: true },
      }),
    ]);
    const visitedPlaces = stamps + new Set(legacy.map((s) => s.name)).size;
    return { stamps, saved, visitedPlaces };
  },

  /** Passport: every stamp with its place, newest first, plus how many places can be stamped. */
  async stamps(userId: number) {
    const [rows, total, forts, sideQuests] = await Promise.all([
      prisma.stamp.findMany({
        where: { userId },
        orderBy: { collectedAt: 'desc' },
        select: { collectedAt: true, place: { select: { id: true, name: true, name_mr: true, category: true, kind: true, area: true, xp: true, estYear: true, catalogueName: true } } },
      }),
      prisma.place.count({ where: { curated: true, status: 'PUBLISHED' } }),
      prisma.stamp.count({ where: { userId, place: { category: 'Fort' } } }),
      prisma.spotVisit.count({ where: { userId } }),
    ]);
    return { rows, total, forts, sideQuests };
  },

  // ── Avatar (stored re-encoded; served by random key) ─────────
  setAvatar: (userId: number, key: string, data: Buffer, avatarUrl: string) =>
    prisma.$transaction([
      prisma.avatar.deleteMany({ where: { userId } }),
      prisma.avatar.create({ data: { key, userId, data } }),
      prisma.user.update({ where: { id: userId }, data: { avatarUrl } }),
    ]),
  removeAvatar: (userId: number) =>
    prisma.$transaction([prisma.avatar.deleteMany({ where: { userId } }), prisma.user.update({ where: { id: userId }, data: { avatarUrl: null } })]),
  avatarByKey: (key: string) => prisma.avatar.findUnique({ where: { key }, select: { data: true, mime: true } }),
};

/** Queries that end every session of a user, for use inside a transaction. */
export const revokeAllOps = (userId: number): Prisma.PrismaPromise<unknown>[] => [
  prisma.refreshToken.updateMany({ where: { userId, revokedAt: null }, data: { revokedAt: new Date() } }),
  prisma.refreshToken.updateMany({ where: { userId, rotatedAt: { not: null } }, data: { rotatedAt: null } }),
];

export const refreshTokensRepo = {
  create: (data: { userId: number; tokenHash: string; expiresAt: Date }) => prisma.refreshToken.create({ data }),
  findByHash: (tokenHash: string) => prisma.refreshToken.findUnique({ where: { tokenHash } }),
  revoke: (id: string) => prisma.refreshToken.update({ where: { id }, data: { revokedAt: new Date() } }),
  /** Retire a token because it is being exchanged. Atomic: false if another request got there first. */
  rotate: async (id: string) => {
    const now = new Date();
    const { count } = await prisma.refreshToken.updateMany({ where: { id, revokedAt: null }, data: { revokedAt: now, rotatedAt: now } });
    return count === 1;
  },
  /** Sign out everywhere (password reset, stolen token): also closes the rotation grace window. */
  revokeAllForUser: (userId: number) => prisma.$transaction(revokeAllOps(userId)),
};
