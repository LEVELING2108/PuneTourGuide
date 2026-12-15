/**
 * Calls to /api/v1/admin. The access token lives only in this module (never in storage); the
 * refresh token is an httpOnly cookie the browser sends to /api/v1/admin/auth only.
 *
 * Refreshing rotates the cookie and the server treats a reused one as stolen (every session ends),
 * so refreshes are serialised: one at a time in this tab, and across tabs with a Web Lock, so the
 * second tab sends the cookie the first one just received.
 */
import type { Admin } from './types';

export const API_BASE = '/api/v1/admin';

export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

export type Session = { admin: Admin; sessionExpiresAt: string };
type SessionReply = Session & { accessToken: string };

let accessToken: string | null = null;
let session: Session | null = null;
let refreshing: Promise<Session | null> | null = null;
const listeners = new Set<() => void>();

export const getSession = () => session;

export function subscribe(fn: () => void) {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

function setSession(reply: SessionReply | null) {
  accessToken = reply?.accessToken ?? null;
  session = reply ? { admin: reply.admin, sessionExpiresAt: reply.sessionExpiresAt } : null;
  listeners.forEach((fn) => fn());
}

/** Forget the session in memory (after sign-out, or when the server says it ended). */
export const endSession = () => setSession(null);

async function send<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.body) headers.set('Content-Type', 'application/json');
  if (accessToken) headers.set('Authorization', `Bearer ${accessToken}`);
  const res = await fetch(`${API_BASE}${path}`, { ...init, headers, credentials: 'same-origin', cache: 'no-store' });
  const body = (await res.json().catch(() => null)) as { data?: T; error?: { code?: string; message?: string } } | null;
  if (!res.ok) {
    throw new ApiError(res.status, body?.error?.code ?? `HTTP_${res.status}`, body?.error?.message ?? 'Something went wrong. Try again.');
  }
  return body?.data as T;
}

const withLock = <T,>(fn: () => Promise<T>): Promise<T> =>
  typeof navigator !== 'undefined' && navigator.locks ? (navigator.locks.request('pe-admin-refresh', fn) as Promise<T>) : fn();

/** Words for an API failure on the sign-in and setup pages. */
export const errorText = (err: unknown) =>
  err instanceof ApiError
    ? err.status === 429
      ? 'Too many tries. Wait a few minutes, then try again.'
      : err.status === 503
        ? 'The admin console is not switched on for this server yet.'
        : err.message
    : 'Could not reach the server. Check your connection and try again.';

/**
 * A new access token from the refresh cookie. Resolves null when there is no session (signed out,
 * 12 hours passed, or ended elsewhere); rejects only when the server can't be reached.
 */
export function refreshSession(): Promise<Session | null> {
  refreshing ??= withLock(() => send<SessionReply>('/auth/refresh', { method: 'POST' }))
    .then((reply) => {
      setSession(reply);
      return session;
    })
    .catch((err) => {
      if (err instanceof ApiError && (err.status === 401 || err.status === 403)) {
        setSession(null);
        return null;
      }
      throw err;
    })
    .finally(() => {
      refreshing = null;
    });
  return refreshing;
}

/** A signed-in request. An expired access token is renewed once, then the request is repeated. */
export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  try {
    return await send<T>(path, init);
  } catch (err) {
    if (!(err instanceof ApiError) || err.status !== 401 || err.code !== 'ADMIN_AUTH_REQUIRED') throw err;
    if (!(await refreshSession())) throw err;
    return send<T>(path, init);
  }
}

// ── Sign-in, setup, sign-out ────────────────────────────────────
export const signIn = (email: string, password: string) =>
  send<{ ticket: string }>('/auth/login', { method: 'POST', body: JSON.stringify({ email, password }) });

export async function verifyCode(ticket: string, code: string) {
  setSession(await send<SessionReply>('/auth/2fa', { method: 'POST', body: JSON.stringify({ ticket, code }) }));
}

export type SetupInfo = { name: string; email: string; role: Admin['role']; secret: string; otpauthUrl: string };

export const startSetup = (token: string) => send<SetupInfo>('/auth/setup/start', { method: 'POST', body: JSON.stringify({ token }) });

export async function finishSetup(token: string, password: string, code: string) {
  setSession(await send<SessionReply>('/auth/setup/finish', { method: 'POST', body: JSON.stringify({ token, password, code }) }));
}

export async function signOut() {
  try {
    await api('/auth/logout', { method: 'POST' });
  } finally {
    setSession(null);
  }
}

/** Test helper. */
export const resetApiForTests = () => {
  accessToken = null;
  session = null;
  refreshing = null;
  listeners.clear();
};
