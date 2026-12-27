import type { AdminUser } from '@prisma/client';
import type { NextFunction, Request, Response } from 'express';
import { env } from '../../config/env';
import { AppError, badRequest, forbidden, unauthorized } from '../../lib/errors';
import { logger } from '../../lib/logger';
import { adminUsersRepo, auditRepo, roleGrantsRepo, type AuditEntry } from './admin.repository';
import { verifyAdminAccess } from './adminTokens';
import { NEEDS_REASON, permissionsOf, type Permission } from './permissions';

/** Without ADMIN_JWT_SECRET the console is switched off: every admin route answers 503. */
export const adminEnabled = (_req: Request, _res: Response, next: NextFunction) =>
  env.ADMIN_JWT_SECRET ? next() : next(new AppError(503, 'ADMIN_DISABLED', 'The admin console is not set up on this server'));

const bearer = (req: Request) => {
  const h = req.headers.authorization;
  return h?.startsWith('Bearer ') ? h.slice(7) : null;
};

/**
 * Admin token (never an app token: it is signed with a different secret). The role, and
 * what it may do, is read from the database on every request, so a change takes effect at once.
 */
export const requireAdmin = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const token = bearer(req);
    const id = token ? verifyAdminAccess(token) : null;
    const admin = id ? await adminUsersRepo.byId(id) : null;
    if (!admin || admin.disabledAt || !admin.totpEnabled) return next(unauthorized('ADMIN_AUTH_REQUIRED', 'Please sign in to the admin console'));
    res.locals.admin = admin;
    res.locals.adminPermissions = permissionsOf(admin.role, await roleGrantsRepo.forRole(admin.role));
    next();
  } catch (err) {
    next(err);
  }
};

export const currentAdmin = (res: Response) => res.locals.admin as AdminUser;
export const currentPermissions = (res: Response) => (res.locals.adminPermissions ?? []) as Permission[];

/** Permission check, plus a written reason for the actions that need one (ADMIN.md §3). */
export const requirePermission = (perm: Permission) => (req: Request, res: Response, next: NextFunction) => {
  if (!currentPermissions(res).includes(perm)) return next(forbidden('ADMIN_FORBIDDEN', 'Your role cannot do this'));
  if (NEEDS_REASON.includes(perm)) {
    const reason = typeof req.body?.reason === 'string' ? req.body.reason.trim() : '';
    if (reason.length < 4) return next(badRequest('REASON_REQUIRED', 'Write a short reason (it is kept in the audit log)'));
  }
  next();
};

type AuditInput = { action: string; targetType: string; targetId?: string | number; field?: string; meta?: Record<string, string | number | boolean | null> };

/** One audit row for the signed-in admin. Call after the action (or profile view) succeeds. */
export const audit = (req: Request, res: Response, entry: AuditInput) => auditRepo.add(auditEntry(req, res, entry));

/** The same row unsaved, for changes that write it in their own transaction: no change without its entry. */
export function auditEntry(req: Request, res: Response, entry: AuditInput): AuditEntry {
  const admin = currentAdmin(res);
  return {
    adminId: admin.id,
    action: entry.action,
    targetType: entry.targetType,
    targetId: entry.targetId === undefined ? null : String(entry.targetId),
    field: entry.field ?? null,
    reason: typeof req.body?.reason === 'string' ? req.body.reason.trim().slice(0, 500) : null,
    ip: req.ip ?? null,
    userAgent: req.get('user-agent')?.slice(0, 200) ?? null,
    meta: entry.meta,
  };
}

/**
 * Keys that must never appear in an admin response: positions, emergency contacts and medical
 * details (ADMIN.md §2, rule 1). Matched case-insensitively at any depth.
 * A place's map pin is sent as `pin: [lat, lng]`: it is public catalogue data (GET /places has it
 * too), never a person's position, so it doesn't use these keys.
 */
const FORBIDDEN_KEYS = new Set(
  [
    'lat',
    'lng',
    'lon',
    'latitude',
    'longitude',
    'location',
    'coords',
    'position',
    'positions',
    'contacts',
    'emergencyContacts',
    'contactsAlerted',
    'medical',
    'medicalProfile',
    'bloodGroup',
    'bloodGroupEnc',
    'allergies',
    'allergiesEnc',
    'medicines',
    'medicinesEnc',
    'notes',
    'notesEnc',
    'password',
    'passwordHash',
    'totpSecretEnc',
    'tokenHash',
    'setupTokenHash',
  ].map((k) => k.toLowerCase())
);

/** A phone number anywhere in a response must be masked: no run of 7 or more digits. */
const UNMASKED_PHONE = /\d[\d\s-]{6,}\d/;

export function sensitivePaths(value: unknown, path = '$'): string[] {
  if (Array.isArray(value)) return value.flatMap((v, i) => sensitivePaths(v, `${path}[${i}]`));
  if (!value || typeof value !== 'object') return [];
  const found: string[] = [];
  for (const [key, v] of Object.entries(value)) {
    const here = `${path}.${key}`;
    if (FORBIDDEN_KEYS.has(key.toLowerCase())) found.push(here);
    else if (/phone/i.test(key) && typeof v === 'string' && UNMASKED_PHONE.test(v)) found.push(here);
    else found.push(...sensitivePaths(v, here));
  }
  return found;
}

/**
 * Last line of defence on every admin response: if a forbidden field slips into one, the response
 * is refused (500) instead of sent. Only the field paths are logged, never the values.
 */
export const guardAdminResponses = (_req: Request, res: Response, next: NextFunction) => {
  const json = res.json.bind(res);
  res.json = (body: unknown) => {
    const bad = sensitivePaths(body);
    if (bad.length) {
      logger.error({ fields: bad }, 'admin response blocked: it contained private fields');
      res.status(500);
      return json({ error: { code: 'ADMIN_RESPONSE_BLOCKED', message: 'This response was blocked because it contained private data' } });
    }
    return json(body);
  };
  next();
};
