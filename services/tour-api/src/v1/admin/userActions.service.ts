/**
 * What admins can do to a user's account (ADMIN.md §5). None of it touches SOS: the phone dials 112
 * and texts its saved contacts by itself, signed in or not.
 */
import { emailProvider, sendEmail } from '../../clients/email';
import { env } from '../../config/env';
import { AppError, badRequest, conflict, notFound } from '../../lib/errors';
import { levelFor } from '../../lib/levels';
import { logger } from '../../lib/logger';
import { accountService, escapeHtml } from '../auth/account.service';
import { isSuspended } from '../users/suspension';
import type { AuditEntry } from './admin.repository';
import { usersWhere, type UsersFilter } from './dashboard.service';
import { adminUsersDataRepo } from './stats.repository';
import { userActionsRepo } from './userActions.repository';

const HOUR = 3600_000;
const DURATION_MS = { '24h': 24 * HOUR, '7d': 7 * 24 * HOUR, until_restored: null } as const;
export type SuspendDuration = keyof typeof DURATION_MS;

/** Most rows one CSV can hold; the dialog says so when a filter matches more. */
export const EXPORT_MAX_ROWS = 50_000;
const EXPORT_PAGE = 500;

const target = async (id: number) => {
  const user = await userActionsRepo.target(id);
  if (!user) throw notFound('USER_NOT_FOUND', 'No user with that id');
  return user;
};

const puneTime = (d: Date) => `${new Intl.DateTimeFormat('en-IN', { timeZone: 'Asia/Kolkata', dateStyle: 'long', timeStyle: 'short' }).format(d)} (Pune time)`;

/** In production without an email key nothing would be delivered: say so instead of "sent". */
function assertEmailWorks() {
  if (env.isProd && emailProvider() === 'console') throw new AppError(503, 'EMAIL_NOT_CONFIGURED', 'Email is not set up on this server, so nothing was sent.');
}

/** The account change is already saved, so a failed email is reported, not thrown. */
async function tellUser(user: { name: string; email: string }, subject: string, lines: string[]): Promise<boolean> {
  try {
    assertEmailWorks();
    const all = [`Hi ${user.name || 'there'},`, ...lines];
    await sendEmail({ to: user.email, subject, text: all.join('\n\n'), html: all.map((l) => `<p>${escapeHtml(l).replace(/\n/g, '<br>')}</p>`).join('') });
    return true;
  } catch (err) {
    logger.warn({ err: (err as Error).message }, 'admin: email to a user was not sent');
    return false;
  }
}

/** A cell that a spreadsheet can't run as a formula (names are typed by users) and that keeps commas and quotes. */
export function csvCell(value: string | number): string {
  const s = String(value);
  const safe = typeof value === 'string' && /^[\s]*[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  return /[",\r\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

const day = (d: Date | null | undefined) => (d ? new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(d) : '');

export const EXPORT_COLUMNS = ['Name', 'User ID', 'Joined', 'Last active', 'Language', 'Theme', 'Trips', 'Level', 'Safety set up', 'Status'] as const;

export const userActionsService = {
  /** The one route that returns a full email or phone number. The caller writes the audit entry first. */
  async contact(id: number, field: 'email' | 'phone') {
    const value = (await target(id))[field];
    if (!value) throw notFound('NOTHING_TO_REVEAL', field === 'email' ? 'This account has no email' : 'This account has no phone number');
    return value;
  },

  async assertCanReset(id: number) {
    const user = await target(id);
    if (!user.email) throw badRequest('NO_EMAIL', 'This account has no email, so a reset link can’t be sent');
    assertEmailWorks();
    return { id: user.id, name: user.name, email: user.email };
  },

  /** The normal 30-minute link. It goes to the user only, never back to the admin. */
  async sendReset(user: { id: number; name: string; email: string }) {
    try {
      await accountService.sendResetLink(user);
    } catch (err) {
      logger.warn({ err: (err as Error).message }, 'admin: reset email was not sent');
      throw new AppError(502, 'EMAIL_FAILED', 'The email could not be sent. Try again in a few minutes.');
    }
  },

  async signOutAll(id: number, entry: AuditEntry) {
    await target(id);
    await userActionsRepo.signOutAll(id, entry);
  },

  async suspend(id: number, input: { duration: SuspendDuration; message?: string; reason: string }, entry: AuditEntry) {
    const user = await target(id);
    if (input.message && !user.email) throw badRequest('NO_EMAIL', 'This account has no email, so a message can’t be sent');
    const ms = DURATION_MS[input.duration];
    const until = ms === null ? null : new Date(Date.now() + ms);
    await userActionsRepo.suspend(id, { suspendedUntil: until, suspendReason: input.reason }, entry);
    const emailed =
      input.message && user.email
        ? await tellUser({ name: user.name, email: user.email }, 'Your Pune Explorer account is paused', [
            until ? `Your Pune Explorer account is paused until ${puneTime(until)}. You can sign in again after that.` : 'Your Pune Explorer account is paused.',
            input.message,
            'Your trips and stamps are kept. SOS on your phone still calls 112 without an account.',
          ])
        : null;
    return { suspendedUntil: until, emailed };
  },

  async restore(id: number, message: string | undefined, entry: AuditEntry) {
    const user = await target(id);
    if (!isSuspended(user)) throw conflict('NOT_SUSPENDED', 'This account is not suspended');
    if (message && !user.email) throw badRequest('NO_EMAIL', 'This account has no email, so a message can’t be sent');
    await userActionsRepo.restore(id, entry);
    const emailed =
      message && user.email
        ? await tellUser({ name: user.name, email: user.email }, 'Your Pune Explorer account is open again', ['Your Pune Explorer account is open again. You can sign in now.', message])
        : null;
    return { emailed };
  },

  async remove(id: number, confirmId: number, entry: AuditEntry) {
    if (confirmId !== id) throw badRequest('CONFIRM_MISMATCH', 'The user ID you typed does not match this account');
    const user = await target(id);
    await userActionsRepo.remove(id, user.phone, entry);
  },

  /** The Users list as CSV, newest first. The query reads no contact details, so none can end up in the file. */
  async exportCsv(filter: UsersFilter) {
    const { where, searchedBy } = usersWhere(filter);
    const lines: string[] = [EXPORT_COLUMNS.join(',')];
    let cursor: number | undefined;
    while (lines.length <= EXPORT_MAX_ROWS) {
      const rows = await adminUsersDataRepo.exportPage(where, Math.min(EXPORT_PAGE, EXPORT_MAX_ROWS - lines.length + 1), cursor);
      if (!rows.length) break;
      const active = await adminUsersDataRepo.lastActive(rows.map((u) => u.id));
      for (const u of rows) {
        const cells: (string | number)[] = [
          u.name,
          u.id,
          day(u.createdAt),
          day(active.get(u.id)),
          u.language,
          u.theme,
          u._count.dayRuns,
          levelFor(u.xp).level,
          u._count.contacts ? 'Yes' : 'No',
          isSuspended(u) ? 'Suspended' : 'Active',
        ];
        lines.push(cells.map(csvCell).join(','));
      }
      cursor = rows[rows.length - 1].id;
    }
    // The byte-order mark makes Excel read Marathi and other names correctly
    return { csv: `\uFEFF${lines.join('\r\n')}\r\n`, rows: lines.length - 1, searchedBy };
  },
};
