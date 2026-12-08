/**
 * The text shown for an API error in the app's language.
 * English keeps the server's own message. Other languages look the error code up in `apiError.*`;
 * a code without a translation falls back to the server's English text.
 */
import i18n, { uiLanguage, weekdayText } from '../i18n';

/** Codes that share one message with another code. */
const SAME_AS: Record<string, string> = {
  TOKEN_INVALID: 'UNAUTHORIZED',
  REFRESH_MISSING: 'SESSION_EXPIRED',
  REFRESH_INVALID: 'SESSION_EXPIRED',
  REFRESH_EXPIRED: 'SESSION_EXPIRED',
  REFRESH_REUSED: 'SESSION_EXPIRED',
};

/** Problems on our side or in the request itself: the user only needs "Something went wrong". */
const GENERIC = new Set(['INTERNAL', 'BAD_JSON', 'ORIGIN_NOT_ALLOWED', 'IDEMPOTENCY_KEY_REQUIRED', 'IDEMPOTENCY_KEY_REUSED']);

/** Values a message needs from the error's details; without them the server's text is used. */
const NEEDS: Record<string, string[]> = {
  CONTACT_LIMIT: ['max'],
  TEST_ALERT_LIMIT: ['max'],
  DAY_EMPTY: ['day'],
  ALREADY_IN_PLAN: ['place', 'weekday'],
  OTP_COOLDOWN: ['seconds'],
  OTP_WRONG: ['left'],
};

export function errorMessage(status: number, code: string, serverMessage: string, details?: unknown): string {
  const lang = uiLanguage(i18n.language);
  if (lang === 'en') return serverMessage;
  if (code === 'OFFLINE') return i18n.t('auth.offline');
  if (GENERIC.has(code)) return i18n.t('auth.genericError');

  const d = (details && typeof details === 'object' && !Array.isArray(details) ? details : {}) as Record<string, unknown>;
  const need = NEEDS[code];
  if (need && !need.every((k) => d[k] !== undefined && d[k] !== null && d[k] !== '')) return serverMessage;

  if (code === 'OTP_WRONG') {
    const left = Number(d.left);
    return left > 0 ? i18n.t('apiError.OTP_WRONG', { count: left }) : i18n.t('apiError.OTP_WRONG_LAST');
  }
  if (code === 'ALREADY_IN_PLAN') {
    const place = lang === 'mr' && typeof d.placeMr === 'string' && d.placeMr ? d.placeMr : String(d.place);
    return i18n.t('apiError.ALREADY_IN_PLAN', { place, day: weekdayText(String(d.weekday)) });
  }

  const key = `apiError.${SAME_AS[code] ?? code}`;
  if (i18n.exists(key)) return i18n.t(key, d);
  // Gateway errors (HTTP_502 and the like) carry no useful text
  return status >= 500 || status === 0 ? i18n.t('auth.genericError') : serverMessage;
}
