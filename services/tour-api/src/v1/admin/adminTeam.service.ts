/**
 * Admins and roles (A6a), for the Owner: invite, change a role, send a new setup link, disable, and
 * edit what each role can do. The Owner account itself is only ever changed on the server
 * (npm run admin:owner), so nobody can lock themselves out of the console from inside it.
 */
import { Prisma, type AdminRole, type AdminUser } from '@prisma/client';
import { emailProvider, sendEmail } from '../../clients/email';
import { env } from '../../config/env';
import { badRequest, conflict, notFound } from '../../lib/errors';
import { logger } from '../../lib/logger';
import { escapeHtml } from '../auth/account.service';
import { adminTeamRepo, adminUsersRepo, roleGrantsRepo, type AuditEntry } from './admin.repository';
import { INVITE_TTL_MS, newSetupLink, SETUP_LINK_TTL_MS } from './adminAuth.service';
import { ADMIN_ROLES, OWNER_ONLY, permissionsOf, REQUIRES, type Permission } from './permissions';

type Meta = Record<string, string | number | boolean | null>;
/** Builds the audit row for the signed-in admin and this request. */
type Entry = (e: { action: string; targetType: 'admin' | 'role'; targetId: string | number; meta?: Meta }) => AuditEntry;

/** `link` only when the email could not go out: the Owner passes it on. It is shown once and never logged. */
export type LinkResult = { id: number; emailed: boolean; expiresAt: string; link?: string };

const ROLE_WORDS: Record<AdminRole, string> = { OWNER: 'Owner', ADMIN: 'Admin', SUPPORT: 'Support', VIEWER: 'Viewer' };

const statusOf = (a: { disabledAt: Date | null; totpEnabled: boolean; setupExpiresAt: Date | null }) => {
  if (a.disabledAt) return 'disabled' as const;
  if (a.totpEnabled) return 'active' as const;
  return a.setupExpiresAt && a.setupExpiresAt > new Date() ? ('invited' as const) : ('expired' as const);
};

/** An admin the console may change: anyone but the Owner. */
async function target(id: number): Promise<AdminUser> {
  const admin = await adminUsersRepo.byId(id);
  if (!admin) throw notFound('ADMIN_NOT_FOUND', 'No admin with that id');
  if (admin.role === 'OWNER') throw conflict('OWNER_LOCKED', 'The Owner account can only be changed on the server.');
  return admin;
}

type Mail = { subject: string; intro: string; after: string[] };

const inviteMail = (role: AdminRole): Mail => ({
  subject: 'You are invited to the Pune Explorer admin console',
  intro: `You have been invited to the Pune Explorer admin console as ${ROLE_WORDS[role]}. Open this link to choose a password and set up your 2-step code:`,
  after: [
    'The link works once, for 7 days. You need an authenticator app on your phone, such as Google Authenticator.',
    `If you did not expect this, ignore this email. After that, the console is at ${env.ADMIN_URL}`,
  ],
});

const RESET_MAIL: Mail = {
  subject: 'Set up your Pune Explorer admin sign-in again',
  intro: 'The Owner reset your admin password and 2-step code. Open this link to choose new ones:',
  after: ['The link works once, for 24 hours. Your old password and code no longer work.', 'If you did not ask for this, tell the Owner.'],
};

/** False when email is off or failed: the admin is already saved, so the Owner gets the link instead. */
async function emailLink(to: { email: string; name: string }, mail: Mail, url: string): Promise<boolean> {
  if (emailProvider() === 'console') return false;
  const p = (text: string) => `<p>${escapeHtml(text)}</p>`;
  try {
    await sendEmail({
      to: to.email,
      subject: mail.subject,
      text: [`Hi ${to.name},`, mail.intro, url, ...mail.after].join('\n\n'),
      html: [p(`Hi ${to.name},`), p(mail.intro), `<p><a href="${escapeHtml(url)}">Set up your admin account</a></p>`, ...mail.after.map(p)].join(''),
    });
    return true;
  } catch (err) {
    logger.warn({ err: (err as Error).message }, 'admin: setup link email was not sent');
    return false;
  }
}

const result = (id: number, emailed: boolean, link: { expiresAt: Date; url: string }): LinkResult => ({
  id,
  emailed,
  expiresAt: link.expiresAt.toISOString(),
  ...(emailed ? {} : { link: link.url }),
});

const emailTaken = () => conflict('ADMIN_EXISTS', 'Someone with that email is already an admin. Find them in the list.');

export const adminTeamService = {
  async list() {
    const rows = await adminTeamRepo.list();
    return {
      items: rows.map((a) => ({
        id: a.id,
        name: a.name,
        email: a.email,
        role: a.role,
        status: statusOf(a),
        twoStep: a.totpEnabled,
        inviteExpiresAt: !a.totpEnabled && !a.disabledAt ? (a.setupExpiresAt?.toISOString() ?? null) : null,
        createdAt: a.createdAt.toISOString(),
        lastSeenAt: a.lastSeenAt?.toISOString() ?? null,
      })),
      // So the invite dialog can say what will happen
      emailOn: emailProvider() !== 'console',
    };
  },

  async invite(body: { email: string; name: string; role: AdminRole }, invitedById: number, entry: Entry): Promise<LinkResult> {
    if (await adminUsersRepo.byEmail(body.email)) throw emailTaken();
    const link = await newSetupLink(INVITE_TTL_MS);
    const admin = await adminTeamRepo
      .invite({ ...body, setupTokenHash: link.tokenHash, setupExpiresAt: link.expiresAt, invitedById }, (id) =>
        entry({ action: 'admin.invite', targetType: 'admin', targetId: id, meta: { role: body.role } })
      )
      .catch((err) => {
        // Two invites for one email at the same moment
        if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') throw emailTaken();
        throw err;
      });
    return result(admin.id, await emailLink(admin, inviteMail(admin.role), link.url), link);
  },

  /**
   * A new one-time setup link. Not set up yet: the invite again, for 7 days. Already set up (lost
   * phone or password): the old password, 2-step code and sessions stop working now; 24 hours.
   */
  async sendLink(id: number, entry: Entry): Promise<LinkResult> {
    const admin = await target(id);
    if (admin.disabledAt) throw conflict('ADMIN_IS_DISABLED', 'This admin is disabled. Enable them first.');
    const again = !admin.totpEnabled;
    const link = await newSetupLink(again ? INVITE_TTL_MS : SETUP_LINK_TTL_MS);
    await adminTeamRepo.change(
      id,
      { setupTokenHash: link.tokenHash, setupExpiresAt: link.expiresAt, passwordHash: null, totpSecretEnc: null, totpEnabled: false, totpLastStep: 0 },
      true,
      entry({ action: again ? 'admin.invite.resend' : 'admin.setup.relinked', targetType: 'admin', targetId: id })
    );
    return result(id, await emailLink(admin, again ? inviteMail(admin.role) : RESET_MAIL, link.url), link);
  },

  async changeRole(id: number, role: AdminRole, entry: Entry) {
    const admin = await target(id);
    if (admin.role !== role) {
      await adminTeamRepo.change(id, { role }, false, entry({ action: 'admin.role', targetType: 'admin', targetId: id, meta: { from: admin.role, to: role } }));
    }
    return { id, role };
  },

  /** Signed out at once, and an unused setup link stops working. Their audit entries stay. */
  async disable(id: number, entry: Entry) {
    const admin = await target(id);
    if (!admin.disabledAt) {
      await adminTeamRepo.change(id, { disabledAt: new Date(), setupTokenHash: null, setupExpiresAt: null }, true, entry({ action: 'admin.disable', targetType: 'admin', targetId: id }));
    }
    return { id, disabled: true };
  },

  /** Back with the same password and 2-step code; someone who never set up needs a new invite. */
  async enable(id: number, entry: Entry) {
    const admin = await target(id);
    if (admin.disabledAt) await adminTeamRepo.change(id, { disabledAt: null }, false, entry({ action: 'admin.enable', targetType: 'admin', targetId: id }));
    return { id, disabled: false };
  },

  async roles() {
    const [saved, admins] = await Promise.all([roleGrantsRepo.all(), adminTeamRepo.list()]);
    const names = new Map(admins.map((a) => [a.id, a.name]));
    return {
      ownerOnly: OWNER_ONLY,
      requires: REQUIRES,
      roles: ADMIN_ROLES.map((role) => {
        const row = saved.find((s) => s.role === role);
        return {
          role,
          permissions: permissionsOf(role, row?.permissions),
          edited: row?.updatedById ? { at: row.updatedAt.toISOString(), by: names.get(row.updatedById) ?? null } : null,
        };
      }),
    };
  },

  async saveRole(role: AdminRole, wanted: Permission[], adminId: number, entry: Entry) {
    if (wanted.some((p) => OWNER_ONLY.includes(p))) throw badRequest('OWNER_ONLY_PERMISSION', 'Deleting accounts and managing admins stay with the Owner.');
    const after = permissionsOf(role, wanted);
    const missing = after.find((p) => REQUIRES[p] && !after.includes(REQUIRES[p]!));
    if (missing) throw badRequest('PERMISSION_NEEDS_ANOTHER', `"${missing}" only works together with "${REQUIRES[missing]}".`);
    const before = permissionsOf(role, await roleGrantsRepo.forRole(role));
    const added = after.filter((p) => !before.includes(p));
    const removed = before.filter((p) => !after.includes(p));
    if (added.length || removed.length) {
      const meta = { added: added.join(', ') || null, removed: removed.join(', ') || null };
      await roleGrantsRepo.save(role, after, adminId, entry({ action: 'role.edit', targetType: 'role', targetId: role, meta }));
    }
    return { role, permissions: after };
  },
};
