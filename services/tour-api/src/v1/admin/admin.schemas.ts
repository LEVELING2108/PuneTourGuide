import { z } from 'zod';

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
