import type { AdminRole } from '@prisma/client';
import { adminUsersRepo } from '../src/v1/admin/admin.repository';
import { newSetupLink } from '../src/v1/admin/adminAuth.service';
import { codeAt, stepAt } from '../src/v1/admin/totp';
import { api } from './helpers';

let n = 0;
export const ADMIN_PASSWORD = 'Long-admin-password-42';

/** An admin with a setup link, as the admin:owner script or an invite would make. */
export async function inviteAdmin(role: AdminRole = 'OWNER') {
  n += 1;
  const email = `admin${n}-${Date.now()}@example.com`;
  const link = await newSetupLink();
  const admin = await adminUsersRepo.create({ email, name: `Admin ${n}`, role, setupTokenHash: link.tokenHash, setupExpiresAt: link.expiresAt });
  return { admin, email, token: link.token };
}

/** Invite + finish setup: a signed-in admin. */
export async function signedInAdmin(role: AdminRole = 'OWNER') {
  const { admin, email, token } = await inviteAdmin(role);
  const start = await api().post('/api/v1/admin/auth/setup/start').send({ token });
  const secret = start.body.data.secret as string;
  const res = await api()
    .post('/api/v1/admin/auth/setup/finish')
    .send({ token, password: ADMIN_PASSWORD, code: codeAt(secret, stepAt(Date.now())) });
  if (res.status !== 200) throw new Error(`setup failed: ${res.status} ${JSON.stringify(res.body)}`);
  return { id: admin.id, email, secret, token: res.body.data.accessToken as string, cookie: res.headers['set-cookie'] as unknown as string[] };
}
