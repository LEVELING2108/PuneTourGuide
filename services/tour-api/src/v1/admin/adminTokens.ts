import jwt from 'jsonwebtoken';
import type { Response } from 'express';
import { env } from '../../config/env';

/** Admin access tokens: 30 minutes, held in the admin console's memory only. */
export const ADMIN_ACCESS_TTL_SECONDS = 30 * 60;
/** Between the password and the 2-step code. */
export const ADMIN_MFA_TTL_SECONDS = 5 * 60;
/** A sign-in lasts 12 hours at most, however often the console refreshes. */
export const ADMIN_SESSION_MAX_MS = 12 * 60 * 60 * 1000;
export const ADMIN_REFRESH_COOKIE = 'pe_admin_rt';

const AUDIENCE = 'pune-explorer-admin';

type Purpose = 'access' | 'mfa';

const sign = (adminId: number, purpose: Purpose, ttl: number) =>
  jwt.sign({ sub: String(adminId), typ: purpose === 'access' ? 'admin' : 'admin-mfa' }, secret(), {
    expiresIn: ttl,
    audience: AUDIENCE,
  });

function secret(): string {
  if (!env.ADMIN_JWT_SECRET) throw new Error('ADMIN_JWT_SECRET is not set');
  return env.ADMIN_JWT_SECRET;
}

export const signAdminAccess = (adminId: number) => sign(adminId, 'access', ADMIN_ACCESS_TTL_SECONDS);
/** Proves the password was right; only POST /admin/auth/2fa accepts it. */
export const signMfaTicket = (adminId: number) => sign(adminId, 'mfa', ADMIN_MFA_TTL_SECONDS);

function verify(token: string, purpose: Purpose): number | null {
  if (!env.ADMIN_JWT_SECRET) return null;
  try {
    const decoded = jwt.verify(token, env.ADMIN_JWT_SECRET, { audience: AUDIENCE });
    if (typeof decoded !== 'object' || !decoded) return null;
    if (decoded.typ !== (purpose === 'access' ? 'admin' : 'admin-mfa')) return null;
    const id = Number(decoded.sub);
    return Number.isInteger(id) && id > 0 ? id : null;
  } catch {
    return null;
  }
}

export const verifyAdminAccess = (token: string) => verify(token, 'access');
export const verifyMfaTicket = (token: string) => verify(token, 'mfa');

/** The console is served from its own host; the cookie never leaves the admin auth routes. */
const cookieOptions = () => ({ httpOnly: true, secure: env.isProd, sameSite: 'strict' as const, path: '/api/v1/admin/auth' });

export const setAdminRefreshCookie = (res: Response, token: string, expires: Date) =>
  res.cookie(ADMIN_REFRESH_COOKIE, token, { ...cookieOptions(), expires });

export const clearAdminRefreshCookie = (res: Response) => res.clearCookie(ADMIN_REFRESH_COOKIE, cookieOptions());
