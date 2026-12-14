/* Who can do what in the admin console. Matches the "What each role can do" table and the role editor.
 * There is deliberately NO permission for live locations, emergency contacts or medical details:
 * no admin route reads those fields, so no role can be given them. */
export type AdminRole = "OWNER" | "ADMIN" | "SUPPORT" | "VIEWER";

export const PERMISSIONS = [
  "dashboards.view",   // Overview, Safety (events only), System
  "users.view",        // search users, open profiles (contact details masked)
  "users.reveal",      // reveal one email or phone for 60 s, reason required
  "users.suspend",     // suspend or restore; never disables SOS on the phone
  "users.export",      // CSV without contact details, reason required
  "users.delete",      // Owner only
  "places.edit",       // edit places, fix reports
  "places.manage",     // add or hide places
  "jobs.run",          // run a job again from the System page
  "admins.manage",     // invite admins, edit roles: Owner only
] as const;
export type Permission = (typeof PERMISSIONS)[number];

const OWNER_ONLY: Permission[] = ["users.delete", "admins.manage"];

export const DEFAULT_GRANTS: Record<AdminRole, Permission[]> = {
  OWNER: [...PERMISSIONS],
  ADMIN: PERMISSIONS.filter((p) => !OWNER_ONLY.includes(p)),
  SUPPORT: ["dashboards.view", "users.view", "users.reveal", "places.edit"],
  VIEWER: ["dashboards.view"],
};

/** Permissions that need a written reason, stored in the audit log. */
export const NEEDS_REASON: Permission[] = ["users.reveal", "users.suspend", "users.export", "users.delete"];

export function can(role: AdminRole, perm: Permission, grants: Record<AdminRole, Permission[]> = DEFAULT_GRANTS): boolean {
  if (OWNER_ONLY.includes(perm)) return role === "OWNER";
  return grants[role].includes(perm);
}

/** Masks used on every admin response. Full values only come from POST /admin/users/:id/reveal. */
export function maskEmail(email: string): string {
  const [user, domain] = email.split("@");
  if (!domain) return "***";
  return `${user.slice(0, 1)}***@${domain}`;
}

export function maskPhone(phone: string): string {
  const digits = phone.replace(/\D/g, "");
  if (digits.length < 6) return "•••";
  const cc = phone.trim().startsWith("+") ? `+${digits.slice(0, digits.length - 10)} ` : "";
  const local = digits.slice(-10);
  return `${cc}${local.slice(0, 2)}••• ••${local.slice(-3)}`;
}
