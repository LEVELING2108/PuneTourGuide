/**
 * Who can do what in the admin console (design-kit/kaach/admin/docs/ADMIN.md §3).
 * There is deliberately NO permission for live locations, emergency contacts or medical details:
 * no admin route reads those fields, so no role can be given them.
 */
import type { AdminRole } from '@prisma/client';

export type { AdminRole };

export const ADMIN_ROLES: readonly AdminRole[] = ['OWNER', 'ADMIN', 'SUPPORT', 'VIEWER'];

export const PERMISSIONS = [
  'dashboards.view', // Overview, Safety (events and counts only), System
  'users.view', // search users, open profiles (contact details masked)
  'users.reveal', // reveal one email or phone for 60 s, reason required
  'users.suspend', // suspend or restore, end sessions, send a reset link; never affects SOS on the phone
  'users.export', // CSV without contact details, reason required
  'users.delete', // Owner only
  'places.edit', // edit places
  'places.manage', // add or hide places
  'jobs.run', // run a nightly job again from the System page
  'admins.manage', // invite admins, edit roles: Owner only
] as const;
export type Permission = (typeof PERMISSIONS)[number];

/** Never grantable to another role, whatever the role editor says. */
export const OWNER_ONLY: readonly Permission[] = ['users.delete', 'admins.manage'];

export const DEFAULT_GRANTS: Record<AdminRole, readonly Permission[]> = {
  OWNER: PERMISSIONS,
  ADMIN: PERMISSIONS.filter((p) => !OWNER_ONLY.includes(p)),
  SUPPORT: ['dashboards.view', 'users.view', 'users.reveal', 'places.edit'],
  VIEWER: ['dashboards.view'],
};

/** Actions that need a written reason, stored in the audit log. */
export const NEEDS_REASON: readonly Permission[] = ['users.reveal', 'users.suspend', 'users.export', 'users.delete'];

/** Permissions that make no sense alone: opening a profile comes before revealing, suspending or exporting. */
export const REQUIRES: Partial<Record<Permission, Permission>> = {
  'users.reveal': 'users.view',
  'users.suspend': 'users.view',
  'users.export': 'users.view',
  'places.manage': 'places.edit',
  'jobs.run': 'dashboards.view',
};

/**
 * What a role may do. `stored` is the role's saved list (AdminRoleGrant); without one the defaults
 * apply. The Owner always has everything, Owner-only permissions never come from a saved list, and
 * names this version doesn't know are ignored. A permission added in a later version is off for
 * every saved role until the Owner turns it on (or its migration does).
 */
export function permissionsOf(role: AdminRole, stored?: readonly string[] | null): Permission[] {
  if (role === 'OWNER') return [...PERMISSIONS];
  const list: readonly string[] = stored ?? DEFAULT_GRANTS[role];
  return PERMISSIONS.filter((p) => !OWNER_ONLY.includes(p) && list.includes(p));
}

export const can = (role: AdminRole, perm: Permission, stored?: readonly string[] | null) => permissionsOf(role, stored).includes(perm);

/** r***@gmail.com. Full values only ever come from the audited reveal route. */
export function maskEmail(email: string): string {
  const at = email.lastIndexOf('@');
  if (at < 1) return '***';
  return `${email[0]}***${email.slice(at)}`;
}

/** +91 98••• ••412 */
export function maskPhone(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  if (digits.length < 6) return '•••';
  const local = digits.slice(-10);
  const cc = phone.trim().startsWith('+') && digits.length > 10 ? `+${digits.slice(0, digits.length - 10)} ` : '';
  return `${cc}${local.slice(0, 2)}••• ••${local.slice(-3)}`;
}
