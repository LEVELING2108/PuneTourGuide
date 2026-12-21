/** Numbers and times as the console shows them. Times are always Pune time, whatever the admin's computer says. */

const TZ = 'Asia/Kolkata';

const intFmt = new Intl.NumberFormat('en-IN');
export const num = (n: number | null | undefined) => (n === null || n === undefined ? '–' : intFmt.format(n));

export const pct = (ratio: number, digits = 1) => `${(ratio * 100).toFixed(digits).replace(/\.0+$/, '')}%`;

/** "+8.2%", "−3", or null when there is nothing fair to compare with. */
export function delta(current: number | null, previous: number | null): { text: string; up: boolean } | null {
  if (current === null || previous === null) return null;
  if (previous === 0) return current === 0 ? null : { text: `+${num(current)}`, up: true };
  const change = (current - previous) / previous;
  if (change === 0) return { text: 'same', up: false };
  const text = `${change >= 0 ? '+' : '−'}${Math.abs(change * 100).toFixed(1).replace(/\.0$/, '')}%`;
  return { text, up: change >= 0 };
}

const dayKey = (d: Date) => new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(d);
const hm = (d: Date) => new Intl.DateTimeFormat('en-GB', { timeZone: TZ, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(d);
const dayMonth = (d: Date) => new Intl.DateTimeFormat('en-GB', { timeZone: TZ, day: 'numeric', month: 'short' }).format(d);

/** "12:14" today, "Yest. 22:18", "3 Dec, 22:18". */
export function when(iso: string | null | undefined, now = new Date()) {
  if (!iso) return '–';
  const d = new Date(iso);
  const today = dayKey(now);
  if (dayKey(d) === today) return hm(d);
  if (dayKey(d) === dayKey(new Date(now.getTime() - 86_400_000))) return `Yest. ${hm(d)}`;
  return `${dayMonth(d)}, ${hm(d)}`;
}

/** "3 Oct 2026". */
export const date = (iso: string | null | undefined) =>
  iso ? new Intl.DateTimeFormat('en-GB', { timeZone: TZ, day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(iso)) : '–';

/** Full date and time with seconds, for the audit log. */
export const stamp = (iso: string) =>
  new Intl.DateTimeFormat('en-GB', { timeZone: TZ, day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' }).format(new Date(iso));

/** "2026-12-07" (a Pune day from the API) → "7 Dec". */
export const shortDay = (day: string) => dayMonth(new Date(`${day}T12:00:00+05:30`));

/** An hour from the traffic series → "14:00". */
export const hourLabel = (iso: string) => hm(new Date(iso));

/** "just now", "5 min ago", "3 h ago", "4 days ago". */
export function ago(iso: string | null | undefined, now = Date.now()) {
  if (!iso) return 'Never';
  const s = Math.max(0, Math.round((now - new Date(iso).getTime()) / 1000));
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86_400) return `${Math.floor(s / 3600)} h ago`;
  const days = Math.floor(s / 86_400);
  return `${days} day${days > 1 ? 's' : ''} ago`;
}

/** 93784 s → "1 d 2 h", 4000 → "1 h 6 min". */
export function duration(seconds: number) {
  const d = Math.floor(seconds / 86_400);
  const h = Math.floor((seconds % 86_400) / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  if (d) return `${d} d ${h} h`;
  if (h) return `${h} h ${m} min`;
  return `${m} min`;
}

export const ms = (n: number | null | undefined) => (n === null || n === undefined ? '–' : `${num(n)} ms`);

export function initials(name: string | null | undefined) {
  const parts = (name ?? '').trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return '?';
  return (parts[0][0] + (parts.length > 1 ? parts[parts.length - 1][0] : '')).toUpperCase();
}

const LANGUAGES: Record<string, string> = {
  en: 'English', mr: 'Marathi', hi: 'Hindi', gu: 'Gujarati', ta: 'Tamil', te: 'Telugu', kn: 'Kannada', ml: 'Malayalam',
  bn: 'Bengali', or: 'Odia', pa: 'Punjabi', ne: 'Nepali', as: 'Assamese', kok: 'Konkani', mai: 'Maithili', ur: 'Urdu',
  sd: 'Sindhi', ks: 'Kashmiri',
};
export const languageName = (code: string) => LANGUAGES[code] ?? code;

export const ROLE_NAMES = { OWNER: 'Owner', ADMIN: 'Admin', SUPPORT: 'Support', VIEWER: 'Viewer' } as const;

export const greeting = (now = new Date()) => {
  const h = Number(new Intl.DateTimeFormat('en-GB', { timeZone: TZ, hour: 'numeric', hourCycle: 'h23' }).format(now));
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
};

/** "JBSWY3DPEHPK3PXP" → "JBSW Y3DP EHPK 3PXP", easier to type by hand. */
export const groupSecret = (s: string) => s.replace(/(.{4})/g, '$1 ').trim();

/** What each kind of text is, in words. */
export const SMS_KINDS: Record<string, string> = { sos: 'SOS alerts', safe: '“I’m safe” follow-ups', trip: 'Live share links', otp: 'Sign-in codes', test: 'Test alerts' };

/** A round upper bound for a chart axis: 1608 → 2000, 37 → 40, 0 → 4. */
export function niceMax(max: number, ticks = 4) {
  if (max <= 0) return ticks;
  const raw = max / ticks;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw) ?? 10 * mag;
  return Math.max(step * ticks, ticks);
}

/** What each nightly job does, in words. */
export const JOBS: Record<string, string> = {
  'daily-stats': 'Daily totals for the charts (00:30)',
  cleanup: 'Delete old sessions, codes and texts',
  'help-refresh': 'Refresh nearby hospitals and police',
};
