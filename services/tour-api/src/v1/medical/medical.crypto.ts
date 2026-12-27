import { decrypt, encrypt } from '../../lib/crypto';

export const BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'O+', 'O-', 'AB+', 'AB-'] as const;
export type BloodGroup = (typeof BLOOD_GROUPS)[number];

/** Free text → AES-256-GCM, or null when empty. */
export const seal = (v: string) => (v.trim() ? encrypt(v.trim()) : null);

/** Back to text. A changed key or a damaged value reads as empty: never fail a screen or an SOS alert over it. */
export const open = (v: string | null) => {
  if (!v) return '';
  try {
    return decrypt(v).trim();
  } catch {
    return '';
  }
};

const known = (v: string | null): BloodGroup | null => BLOOD_GROUPS.find((g) => g === v) ?? null;

/** Padded to one length, so the size of the stored value does not give away an AB group. */
export const sealBloodGroup = (v: string | null) => (v ? encrypt(v.padEnd(3)) : null);

/**
 * A plain value wins when there is one: this version never writes it, so it was saved by an older version after the
 * encrypted one (a rollback) and is newer. sealPlainBloodGroups converts it at the next start.
 */
export const openBloodGroup = (m: { bloodGroup: string | null; bloodGroupEnc: string | null }): BloodGroup | null =>
  known(m.bloodGroup) ?? known(open(m.bloodGroupEnc));
