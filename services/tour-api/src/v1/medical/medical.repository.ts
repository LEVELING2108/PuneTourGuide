import { prisma } from '../../lib/prisma';

export type MedicalRow = {
  /** Old plain column: only ever written as null. */
  bloodGroup: null;
  bloodGroupEnc: string | null;
  allergiesEnc: string | null;
  medicinesEnc: string | null;
  notesEnc: string | null;
  showOnLockScreen: boolean;
};

export const medicalRepo = {
  get: (userId: number) =>
    prisma.medicalProfile.findUnique({
      where: { userId },
      select: { bloodGroup: true, bloodGroupEnc: true, allergiesEnc: true, medicinesEnc: true, notesEnc: true, showOnLockScreen: true, updatedAt: true },
    }),

  upsert: (userId: number, data: MedicalRow) =>
    prisma.medicalProfile.upsert({ where: { userId }, create: { userId, ...data }, update: data, select: { updatedAt: true } }),

  /** Profiles that still hold a plain blood group (saved before it was encrypted). */
  plainBloodGroups: (take: number) =>
    prisma.medicalProfile.findMany({ where: { bloodGroup: { not: null } }, select: { userId: true, bloodGroup: true, updatedAt: true }, take }),

  /** Swap plain for encrypted, only if the person has not saved a different one meanwhile. Keeps their "updated" time. */
  sealBloodGroup: async (row: { userId: number; bloodGroup: string | null; updatedAt: Date }, bloodGroupEnc: string | null) =>
    (
      await prisma.medicalProfile.updateMany({
        where: { userId: row.userId, bloodGroup: row.bloodGroup },
        data: { bloodGroup: null, bloodGroupEnc, updatedAt: row.updatedAt },
      })
    ).count,

  remove: (userId: number) => prisma.medicalProfile.deleteMany({ where: { userId } }),
};
