/**
 * Admin console bootstrap, run on the server by whoever holds SSH access.
 *   First Owner:   npm run admin:owner -w services/tour-api -- --email you@example.com --name "Your Name"
 *   Lost phone:    npm run admin:owner -w services/tour-api -- --email you@example.com --new-link
 * Production: docker compose --env-file .env.production run --rm app node dist/scripts/admin-owner.js --email ... --name ...
 *
 * Prints a one-time setup link (valid 24 hours). Opening it sets the password and the 2-step code.
 * Other admins are invited from the console by the Owner, not from here.
 * The link is a secret: open it yourself, never paste it into chats, tickets or logs.
 */
import { prisma } from '../lib/prisma';
import { closeCache } from '../services/cacheService';
import { adminSessionsRepo, adminUsersRepo, auditRepo } from '../v1/admin/admin.repository';
import { newSetupLink } from '../v1/admin/adminAuth.service';

const arg = (name: string) => {
  const i = process.argv.indexOf(name);
  return i === -1 ? undefined : process.argv[i + 1];
};

async function main() {
  const email = arg('--email')?.trim().toLowerCase();
  if (!email || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw new Error('--email is required, e.g. --email you@example.com');
  const existing = await adminUsersRepo.byEmail(email);

  if (process.argv.includes('--new-link')) {
    if (!existing) throw new Error('No admin with that email');
    const link = await newSetupLink();
    await adminUsersRepo.resetSetup(existing.id, link.tokenHash, link.expiresAt);
    await adminSessionsRepo.revokeAll(existing.id);
    await auditRepo.add({ adminId: existing.id, action: 'admin.setup.relinked', targetType: 'admin', targetId: String(existing.id), meta: { by: 'server-script' } });
    console.error('[admin] New setup link (24 hours). The old password and 2-step code no longer work:');
    console.log(link.url);
    return;
  }

  const name = arg('--name')?.trim();
  if (!name) throw new Error('--name is required, e.g. --name "Sourav Suman"');
  if (existing) throw new Error('That admin already exists. Use --new-link to issue a fresh setup link.');
  if ((await adminUsersRepo.countOwners()) > 0) throw new Error('An Owner already exists. Invite other admins from the console.');

  const link = await newSetupLink();
  const admin = await adminUsersRepo.create({ email, name, role: 'OWNER', setupTokenHash: link.tokenHash, setupExpiresAt: link.expiresAt });
  await auditRepo.add({ adminId: admin.id, action: 'admin.created', targetType: 'admin', targetId: String(admin.id), meta: { role: 'OWNER', by: 'server-script' } });
  console.error('[admin] Owner created. Open this link within 24 hours to set your password and 2-step code:');
  console.log(link.url);
}

main()
  .catch((err: Error) => {
    console.error(`[admin] Failed: ${err.message}`);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
    await closeCache();
  });
