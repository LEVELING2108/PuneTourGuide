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
