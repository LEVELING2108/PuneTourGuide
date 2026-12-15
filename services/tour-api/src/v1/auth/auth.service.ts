import bcrypt from 'bcryptjs';
import { env } from '../../config/env';
import { randomToken, sha256 } from '../../lib/crypto';
import { conflict, forbidden, unauthorized } from '../../lib/errors';
import { signAccessToken } from '../../lib/tokens';
import { toUserDto, type UserDto } from '../users/users.dto';
import { refreshTokensRepo, usersRepo } from '../users/users.repository';
import { isSuspended, type SuspensionFields } from '../users/suspension';
import type { LoginInput, RegisterInput } from './auth.schemas';

/** How long an exchanged refresh token still yields a session (concurrent tabs, network retries). */
const ROTATION_GRACE_MS = 30_000;

export const BCRYPT_COST = 12;

export type Session = {
  user: UserDto;
  accessToken: string;
  refreshToken: string;
  refreshExpires: Date;
  isNewUser: boolean;
};

// Compared against when the email is unknown, so timing doesn't reveal which emails exist
const DUMMY_HASH = bcrypt.hashSync('pune-explorer-timing-guard', 4);

/** A suspended account gets no session, however it signs in. SOS needs no session, so it is unaffected. */
export function assertNotSuspended(user: SuspensionFields) {
  if (isSuspended(user)) throw forbidden('ACCOUNT_SUSPENDED', 'Your account is paused. SOS works without an account.');
}

export const authService = {
  /**
   * Access token (15 min) + rotating refresh token (stored hashed). Every sign-in method and every
   * renewal ends here, so this is where a suspended account is refused.
   */
  async issueSession(userId: number, isNewUser = false): Promise<Session> {
    const user = await usersRepo.findById(userId);
    if (!user) throw unauthorized();
    assertNotSuspended(user);
    const refreshToken = randomToken(32);
    const refreshExpires = new Date(Date.now() + env.REFRESH_TOKEN_TTL_DAYS * 24 * 60 * 60 * 1000);
    await refreshTokensRepo.create({ userId, tokenHash: sha256(refreshToken), expiresAt: refreshExpires });
    return { user: toUserDto(user), accessToken: signAccessToken(userId), refreshToken, refreshExpires, isNewUser };
  },

  async register(input: RegisterInput): Promise<Session> {
    if (await usersRepo.findByEmail(input.email)) {
      throw conflict('EMAIL_TAKEN', 'An account with this email already exists. Try logging in.');
    }
    const user = await usersRepo.create({
      name: input.name,
      email: input.email,
      password: await bcrypt.hash(input.password, BCRYPT_COST),
      interests: input.interests ?? [],
      theme: input.theme ?? 'classic',
      language: input.language ?? 'en',
      termsAcceptedAt: new Date(),
    });
    return this.issueSession(user.id, true);
  },

  async login(input: LoginInput): Promise<Session> {
    const user = await usersRepo.findByEmail(input.email);
    const ok = await bcrypt.compare(input.password, user?.password ?? DUMMY_HASH);
    // Same error for unknown email and wrong password
    if (!user || !user.password || !ok) throw unauthorized('INVALID_CREDENTIALS', 'Email or password is incorrect');
    return this.issueSession(user.id);
  },

  /** Rotate: revoke the presented token, issue a new pair. Reuse of a revoked token revokes everything. */
  async refresh(token: string | undefined): Promise<Session> {
    if (!token) throw unauthorized('REFRESH_MISSING', 'Session expired, please log in again');
    const row = await refreshTokensRepo.findByHash(sha256(token));
    if (!row) throw unauthorized('REFRESH_INVALID', 'Session expired, please log in again');
    if (row.expiresAt < new Date()) throw unauthorized('REFRESH_EXPIRED', 'Session expired, please log in again');
    // Exchanged moments ago: a second tab, or a retry after the response was lost on a mobile
    // network. Give that request its own session instead of treating it as theft.
    const justRotated = (r: { rotatedAt: Date | null }) => !!r.rotatedAt && Date.now() - r.rotatedAt.getTime() < ROTATION_GRACE_MS;
    if (row.revokedAt) {
      if (justRotated(row)) return this.issueSession(row.userId);
      // Used again long after it was exchanged, or after logout / password reset: someone else has
      // a copy. End every session of this account.
      await refreshTokensRepo.revokeAllForUser(row.userId);
      throw unauthorized('REFRESH_REUSED', 'Session expired, please log in again');
    }
    if (!(await refreshTokensRepo.rotate(row.id))) {
      // Another request rotated it between our read and write
      const now = await refreshTokensRepo.findByHash(row.tokenHash);
      if (!now || !justRotated(now)) throw unauthorized('REFRESH_REUSED', 'Session expired, please log in again');
    }
    return this.issueSession(row.userId);
  },

  async logout(token: string | undefined) {
    if (!token) return;
    const row = await refreshTokensRepo.findByHash(sha256(token));
    if (row && !row.revokedAt) await refreshTokensRepo.revoke(row.id);
  },

  async revokeAll(userId: number) {
    await refreshTokensRepo.revokeAllForUser(userId);
  },
};
