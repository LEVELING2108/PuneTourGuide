import { z } from 'zod';
import { PERMISSIONS } from './permissions';

const code = z.string().trim().regex(/^\d{6}$/, 'Enter the 6-digit code from your authenticator app');
const setupToken = z.string().min(20).max(200);

export const adminLoginSchema = z
  .object({
    email: z.string().trim().toLowerCase().email().max(254),
    password: z.string().min(1).max(128),
  })
  .strict();

export const adminTwoStepSchema = z.object({ ticket: z.string().min(20).max(2000), code }).strict();

export const adminSetupStartSchema = z.object({ token: setupToken }).strict();

export const adminSetupFinishSchema = z
  .object({
    token: setupToken,
    // Admins can see more than anyone else, so a longer password than the app asks for
    password: z.string().min(12, 'Use at least 12 characters').max(128),
    code,
  })
  .strict();

// ── Read-only pages (A2) ────────────────────────────────────────
const range = z.enum(['24h', '7d', '30d']).default('24h');
const cursor = z.coerce.number().int().positive().optional();
const limit = z.coerce.number().int().min(1).max(100).default(25);

export const overviewQuery = z.object({ range, days: z.coerce.number().pipe(z.union([z.literal(7), z.literal(30), z.literal(90)])).default(30) }).strict();
export const trafficQuery = z.object({ range }).strict();
export const safetyQuery = z.object({ days: z.coerce.number().int().min(1).max(90).default(30) }).strict();

export const usersQuery = z
  .object({
    q: z.string().trim().max(120).optional(),
    method: z.enum(['email', 'phone', 'google']).optional(),
    language: z.string().trim().regex(/^[a-z]{2,3}$/).optional(),
    status: z.enum(['suspended']).optional(),
    cursor,
    limit,
  })
  .strict();

// ── User actions (A4). requirePermission has already checked the reason is there ────────
const reason = z.string().trim().min(4).max(500);
/** Optional words to the user, sent by email with the suspension or restore. */
const message = z.string().trim().max(1000).optional();

export const revealBody = z.object({ field: z.enum(['email', 'phone']), reason }).strict();
export const passwordResetBody = z.object({ signOutAll: z.boolean().default(false), reason }).strict();
export const reasonBody = z.object({ reason }).strict();
export const suspendBody = z.object({ duration: z.enum(['24h', '7d', 'until_restored']), message, reason }).strict();
export const restoreBody = z.object({ message, reason }).strict();
export const deleteUserBody = z.object({ confirmId: z.number().int().positive(), reason }).strict();
export const exportBody = usersQuery.omit({ cursor: true, limit: true }).extend({ reason }).strict();

export const auditQuery = z
  .object({
    adminId: z.coerce.number().int().positive().optional(),
    action: z.string().trim().max(60).regex(/^[a-z.]+$/).optional(),
    targetType: z.string().trim().max(20).regex(/^[a-z]+$/).optional(),
    targetId: z.string().trim().max(60).optional(),
    from: z.coerce.date().optional(),
    to: z.coerce.date().optional(),
    cursor,
    limit,
  })
  .strict();

// ── Places (A5a) ────────────────────────────────────────────────
export const PLACE_CATEGORIES = ['Heritage', 'Temple', 'Fort', 'Museum', 'Nature', 'Food'] as const;
export const PLACE_FILTERS = ['curated', 'drafts', 'hidden', 'missing-marathi', 'side-quests'] as const;

export const placesQuery = z
  .object({
    q: z.string().trim().max(80).optional(),
    filter: z.enum(PLACE_FILTERS).default('curated'),
    cursor: z.coerce.number().int().min(0).optional(),
    limit,
  })
  .strict();

/** Empty text means "none" for the optional names and descriptions. */
const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .nullable()
    .transform((v) => v || null);
/** Minutes after midnight (the app's "Open now"). */
const minutes = z.number().int().min(0).max(1440).nullable();
/** In or near Pune district: catches swapped or mistyped coordinates. */
const pin = z.tuple([
  z.number().min(17.5, 'Pick a spot in or near Pune').max(19.8, 'Pick a spot in or near Pune'),
  z.number().min(73, 'Pick a spot in or near Pune').max(75.5, 'Pick a spot in or near Pune'),
]);

const placeFields = {
  name: z.string().trim().min(2).max(80),
  nameMr: optionalText(80),
  category: z.enum(PLACE_CATEGORIES),
  kind: optionalText(40),
  area: z.string().trim().min(2).max(60),
  description: z.string().trim().min(10).max(1000),
  descriptionMr: optionalText(1000),
  /** What the app shows, e.g. "9:00 AM - 1:00 PM, 4:00 PM - 8:00 PM" */
  hours: z.string().trim().max(80),
  opensAt: minutes,
  closesAt: minutes,
  entryFee: z.string().trim().max(40),
  free: z.boolean(),
  visitMinutes: z.number().int().min(5).max(720).nullable(),
  accessible: z.boolean(),
  weakSignal: z.boolean(),
  pin,
};

export const placeCreateBody = z.object(placeFields).strict();
/** Only the fields that changed, plus when the admin loaded the place (two people editing at once). */
export const placePatchBody = z
  .object(placeFields)
  .partial()
  .extend({ expectedUpdatedAt: z.string().datetime() })
  .strict();
export const placeStatusBody = z.object({ note: z.string().trim().max(300).optional() }).strict();

// ── User reports (A5b) ──────────────────────────────────────────
export const reportParams = z.object({ id: z.coerce.number().int().positive(), kind: z.enum(['hours', 'fee', 'closed', 'location', 'other']) }).strict();
export const reportFixBody = z.object({ thank: z.boolean().default(false) }).strict();
export const reportDismissBody = z.object({ note: z.string().trim().max(300).optional() }).strict();

// ── Admins and roles (A6a) ──────────────────────────────────────
/** There is one Owner, made on the server; the console gives out the other three. */
const teamRole = z.enum(['ADMIN', 'SUPPORT', 'VIEWER']);
export const inviteBody = z.object({ email: z.string().trim().toLowerCase().email().max(254), name: z.string().trim().min(2).max(80), role: teamRole }).strict();
export const adminRoleBody = z.object({ role: teamRole }).strict();
export const adminDisableBody = z.object({ reason: z.string().trim().max(300).optional() }).strict();
export const roleParams = z.object({ role: z.string().toUpperCase().pipe(teamRole) }).strict();
export const roleGrantBody = z.object({ permissions: z.array(z.enum(PERMISSIONS)).max(PERMISSIONS.length) }).strict();

// ── Bell and search (A6b) ───────────────────────────────────────
export const searchQuery = z
  .object({
    /** Two characters at least, but a user or place number may be one digit */
    q: z.string().trim().max(120).refine((q) => q.length >= 2 || /^\d$/.test(q), 'Type at least 2 characters'),
    /** Audit actions whose words matched what was typed (the site holds the words) */
    actions: z
      .string()
      .max(600)
      .regex(/^[a-z.,]*$/)
      .optional()
      .transform((s) => (s ? s.split(',').filter(Boolean).slice(0, 20) : [])),
  })
  .strict();
