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
    cursor,
    limit,
  })
  .strict();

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
