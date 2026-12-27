import { logger } from '../../lib/logger';
import { open, openBloodGroup, seal, sealBloodGroup, type BloodGroup } from './medical.crypto';
import { medicalRepo } from './medical.repository';

export type MedicalInput = {
  bloodGroup: BloodGroup | null;
  allergies: string;
  medicines: string;
  notes: string;
  showOnLockScreen: boolean;
};

/** TECH_DESIGN §9.8: every detail encrypted at rest (AES-256-GCM); only the owner reads it back. */
export const medicalService = {
  async get(userId: number) {
    const m = await medicalRepo.get(userId);
    if (!m) return { bloodGroup: null, allergies: '', medicines: '', notes: '', showOnLockScreen: true, updatedAt: null, saved: false };
    return {
      bloodGroup: openBloodGroup(m),
      allergies: open(m.allergiesEnc),
      medicines: open(m.medicinesEnc),
      notes: open(m.notesEnc),
      showOnLockScreen: m.showOnLockScreen,
      updatedAt: m.updatedAt.toISOString(),
      saved: true,
    };
  },

  async put(userId: number, input: MedicalInput) {
    const r = await medicalRepo.upsert(userId, {
      bloodGroup: null,
      bloodGroupEnc: sealBloodGroup(input.bloodGroup),
      allergiesEnc: seal(input.allergies),
      medicinesEnc: seal(input.medicines),
      notesEnc: seal(input.notes),
      showOnLockScreen: input.showOnLockScreen,
    });
    return { ...(await this.get(userId)), updatedAt: r.updatedAt.toISOString() };
  },

  async remove(userId: number) {
    await medicalRepo.remove(userId);
    return { removed: true };
  },

  /**
   * Encrypt blood groups saved before they were encrypted. Runs when the API starts and does nothing once all are done.
   * Never throws: the app reads both forms, so a failure here must not stop it from starting.
   */
  async sealPlainBloodGroups(batch = 200) {
    let sealed = 0;
    try {
      for (;;) {
        const rows = await medicalRepo.plainBloodGroups(batch);
        let done = 0;
        for (const row of rows) done += await medicalRepo.sealBloodGroup(row, sealBloodGroup(row.bloodGroup));
        sealed += done;
        if (rows.length < batch || !done) break;
      }
      if (sealed) logger.info({ sealed }, 'plain blood groups encrypted');
    } catch (err) {
      // The code only: a database error's message can quote the values it was given
      const e = err as { code?: string; name?: string };
      logger.error({ code: e.code ?? e.name, sealed }, 'could not encrypt plain blood groups; will retry at the next start');
    }
    return sealed;
  },
};
