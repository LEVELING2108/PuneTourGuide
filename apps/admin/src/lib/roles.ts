import type { Permission, Role } from './types';

export type TeamRole = Exclude<Role, 'OWNER'>;

/** Roles the Owner can give, as the invite dialog describes them. */
export const TEAM_ROLES: { role: TeamRole; text: string }[] = [
  { role: 'ADMIN', text: 'Runs the app day to day: users, places and nightly jobs.' },
  { role: 'SUPPORT', text: 'Helps people: opens profiles and fixes place details.' },
  { role: 'VIEWER', text: 'Looks at the dashboards. No user profiles.' },
];

/** Every permission in words, in the order the role editor shows them. */
export const PERMISSION_GROUPS: { title: string; items: { perm: Permission; text: string; hint?: string }[] }[] = [
  {
    title: 'Users',
    items: [
      { perm: 'users.view', text: 'Search users and open profiles', hint: 'Contact details stay masked' },
      { perm: 'users.reveal', text: 'Reveal email or phone', hint: 'Asks for a reason, written to the audit log' },
      { perm: 'users.suspend', text: 'Suspend or restore accounts', hint: 'Also password resets and signing out. Never turns off SOS on the phone' },
      { perm: 'users.export', text: 'Export users as CSV', hint: 'Contact details are never exported' },
    ],
  },
  {
    title: 'Places',
    items: [
      { perm: 'places.edit', text: 'Edit places and fix reports' },
      { perm: 'places.manage', text: 'Add or hide places' },
    ],
  },
  {
    title: 'System',
    items: [
      { perm: 'dashboards.view', text: 'See dashboards, system status and the audit log' },
      { perm: 'jobs.run', text: 'Run jobs again', hint: 'From the System page' },
    ],
  },
  {
    title: 'Owner only',
    items: [
      { perm: 'users.delete', text: 'Delete accounts', hint: 'Locked to the Owner' },
      { perm: 'admins.manage', text: 'Manage admins and roles', hint: 'Locked to the Owner' },
    ],
  },
];

const WORDS = Object.fromEntries(PERMISSION_GROUPS.flatMap((g) => g.items.map((i) => [i.perm, i.text]))) as Record<string, string>;
export const permissionText = (perm: string) => WORDS[perm] ?? perm;

type Requires = Partial<Record<Permission, Permission>>;

/** Turning one on brings what it needs; turning one off takes what depends on it. */
export function toggled(current: Permission[], perm: Permission, on: boolean, requires: Requires): Permission[] {
  const next = new Set(current);
  if (on) {
    for (let p: Permission | undefined = perm; p; p = requires[p]) next.add(p);
  } else {
    next.delete(perm);
    for (const [p, needs] of Object.entries(requires)) if (needs === perm) next.delete(p as Permission);
  }
  return [...next];
}
