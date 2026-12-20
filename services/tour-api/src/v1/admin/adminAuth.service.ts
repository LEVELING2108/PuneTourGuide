import bcrypt from 'bcryptjs';
import type { AdminUser } from '@prisma/client';
import { env } from '../../config/env';
import { decrypt, encrypt, randomToken, sha256 } from '../../lib/crypto';
import { AppError, badRequest, unauthorized } from '../../lib/errors';
import { BCRYPT_COST } from '../auth/auth.service';
import { adminSessionsRepo, adminUsersRepo, auditRepo, roleGrantsRepo } from './admin.repository';
import { ADMIN_SESSION_MAX_MS, signAdminAccess, signMfaTicket, verifyMfaTicket } from './adminTokens';
import { permissionsOf, type Permission } from './permissions';
import { newTotpSecret, otpauthUrl, verifyCode } from './totp';

/** Who is asking: written to the audit log with each sign-in. */
export type RequestCtx = { ip?: string | null; userAgent?: string | null };

export type AdminSession = { accessToken: string; refreshToken: string; refreshExpires: Date; admin: AdminDto };

export type AdminDto = { id: number; name: string; email: string; role: AdminUser['role']; permissions: string[] };

export const toAdminDto = (a: AdminUser, permissions: Permission[]): AdminDto => ({ id: a.id, name: a.name, email: a.email, role: a.role, permissions });

/** Setup links from the admin:owner script, and for an admin who lost their 2-step phone. */
export const SETUP_LINK_TTL_MS = 24 * 60 * 60 * 1000;
/** Invites are emailed and may wait for someone to read them. */
export const INVITE_TTL_MS = 7 * 24 * 60 * 60 * 1000;

const DUMMY_HASH = bcrypt.hashSync('pune-explorer-admin-timing-guard', 4);

const badCredentials = () => unauthorized('ADMIN_LOGIN_FAILED', 'Email, password or code is not right');
const badLink = () => new AppError(410, 'ADMIN_SETUP_LINK_INVALID', 'This setup link has expired or was already used. Ask the Owner for a new one.');

const canSignIn = (a: AdminUser | null): a is AdminUser => !!a && !a.disabledAt && a.totpEnabled && !!a.passwordHash && !!a.totpSecretEnc;

const audit = (adminId: number, action: string, ctx: RequestCtx, meta?: Record<string, string | number>) =>
  auditRepo.add({ adminId, action, targetType: 'admin', targetId: String(adminId), ip: ctx.ip ?? null, userAgent: ctx.userAgent?.slice(0, 200) ?? null, meta });

async function issueSession(admin: AdminUser, expires = new Date(Date.now() + ADMIN_SESSION_MAX_MS)): Promise<AdminSession> {
  const refreshToken = randomToken();
  await adminSessionsRepo.create(admin.id, sha256(refreshToken), expires);
  return { accessToken: signAdminAccess(admin.id), refreshToken, refreshExpires: expires, admin: toAdminDto(admin, permissionsOf(admin.role, await roleGrantsRepo.forRole(admin.role))) };
}

async function adminForSetup(token: string): Promise<AdminUser> {
  const admin = await adminUsersRepo.bySetupHash(sha256(token));
  if (!admin || admin.disabledAt || !admin.setupExpiresAt || admin.setupExpiresAt < new Date()) throw badLink();
  return admin;
}

/** A fresh one-time setup link for an admin (new account, invite, or a lost phone). */
export async function newSetupLink(ttlMs = SETUP_LINK_TTL_MS): Promise<{ token: string; tokenHash: string; expiresAt: Date; url: string }> {
  const token = randomToken();
  // The token sits in the fragment, so it never reaches a server log or a Referer header
  return { token, tokenHash: sha256(token), expiresAt: new Date(Date.now() + ttlMs), url: `${env.ADMIN_URL.replace(/\/$/, '')}/setup#${token}` };
}

export const adminAuthService = {
  /** Step 1: password. Returns a short ticket for the 2-step code, never a session. */
  async login(email: string, password: string, ctx: RequestCtx): Promise<{ ticket: string }> {
    const admin = await adminUsersRepo.byEmail(email);
    const ok = await bcrypt.compare(password, admin?.passwordHash ?? DUMMY_HASH);
    if (!ok || !canSignIn(admin)) {
      if (admin) await audit(admin.id, 'admin.login.failed', ctx, { step: 'password' });
      throw badCredentials();
    }
    return { ticket: signMfaTicket(admin.id) };
  },

  /** Step 2: the authenticator code. Each code works once. */
  async verifyTwoStep(ticket: string, code: string, ctx: RequestCtx): Promise<AdminSession> {
    const id = verifyMfaTicket(ticket);
    const admin = id ? await adminUsersRepo.byId(id) : null;
    if (!canSignIn(admin)) throw unauthorized('ADMIN_TICKET_INVALID', 'Please sign in again');
    const step = verifyCode(decrypt(admin.totpSecretEnc!), code, admin.totpLastStep);
    if (step === null || !(await adminUsersRepo.useTotpStep(admin.id, step))) {
      await audit(admin.id, 'admin.login.failed', ctx, { step: 'code' });
      throw badCredentials();
    }
    await audit(admin.id, 'admin.login', ctx);
    return issueSession(admin);
  },

  /** New access token; the refresh token rotates but the 12-hour limit from sign-in stays. */
  async refresh(refreshToken: string | undefined): Promise<AdminSession> {
    if (!refreshToken) throw unauthorized('ADMIN_SESSION_INVALID', 'Please sign in again');
    const session = await adminSessionsRepo.byHash(sha256(refreshToken));
    if (!session) throw unauthorized('ADMIN_SESSION_INVALID', 'Please sign in again');
    if (session.revokedAt) {
      // A used refresh token came back: someone may hold a copy. End every session of this admin.
      await adminSessionsRepo.revokeAll(session.adminId);
      throw unauthorized('ADMIN_SESSION_INVALID', 'Please sign in again');
    }
    const admin = await adminUsersRepo.byId(session.adminId);
    if (session.expiresAt < new Date() || !canSignIn(admin) || !(await adminSessionsRepo.revoke(session.id))) {
      throw unauthorized('ADMIN_SESSION_INVALID', 'Please sign in again');
    }
    return issueSession(admin, session.expiresAt);
  },

  async logout(adminId: number, refreshToken: string | undefined, ctx: RequestCtx) {
    if (refreshToken) {
      const session = await adminSessionsRepo.byHash(sha256(refreshToken));
      if (session && session.adminId === adminId) await adminSessionsRepo.revoke(session.id);
    }
    await audit(adminId, 'admin.logout', ctx);
  },

  /** Setup link opened: the 2-step secret to scan (the same one if the page is reloaded). */
  async startSetup(token: string) {
    const admin = await adminForSetup(token);
    const secret = decrypt(admin.totpSecretEnc ?? (await adminUsersRepo.setPendingTotp(admin.id, encrypt(newTotpSecret()))));
    return { name: admin.name, email: admin.email, role: admin.role, secret, otpauthUrl: otpauthUrl(secret, admin.email) };
  },

  /** Setup finished: password set, first code proves the authenticator works, signed in. */
  async finishSetup(token: string, password: string, code: string, ctx: RequestCtx): Promise<AdminSession> {
    const admin = await adminForSetup(token);
    if (!admin.totpSecretEnc) throw badRequest('ADMIN_SETUP_NOT_STARTED', 'Open the setup link again to get your 2-step code');
    const step = verifyCode(decrypt(admin.totpSecretEnc), code, 0);
    if (step === null) throw badRequest('ADMIN_CODE_WRONG', 'That code is not right. Check the time on your phone and try the next code.');
    const passwordHash = await bcrypt.hash(password, BCRYPT_COST);
    if (!(await adminUsersRepo.completeSetup(admin.id, sha256(token), passwordHash, step))) throw badLink();
    await adminSessionsRepo.revokeAll(admin.id);
    await audit(admin.id, 'admin.setup', ctx);
    const fresh = await adminUsersRepo.byId(admin.id);
    return issueSession(fresh!);
  },
};
