/**
 * Writes the admin console makes to a user's account. Each one saves its audit entry in the same
 * transaction: if the entry can't be written, nothing changes.
 */
import { prisma } from '../../lib/prisma';
import { revokeAllOps, usersRepo } from '../users/users.repository';
import { auditRepo, type AuditEntry } from './admin.repository';

export const userActionsRepo = {
  /** Just what an action needs to know about its target. */
  target: (id: number) =>
    prisma.user.findUnique({ where: { id }, select: { id: true, name: true, email: true, phone: true, suspendedAt: true, suspendedUntil: true } }),

  suspend: (id: number, data: { suspendedUntil: Date | null; suspendReason: string }, entry: AuditEntry) =>
    prisma.$transaction([prisma.user.update({ where: { id }, data: { suspendedAt: new Date(), ...data } }), ...revokeAllOps(id), auditRepo.add(entry)]),

  restore: (id: number, entry: AuditEntry) =>
    prisma.$transaction([prisma.user.update({ where: { id }, data: { suspendedAt: null, suspendedUntil: null, suspendReason: null } }), auditRepo.add(entry)]),

  signOutAll: (id: number, entry: AuditEntry) => prisma.$transaction([...revokeAllOps(id), auditRepo.add(entry)]),

  /** The same erasure as "Delete account" in the app. */
  remove: (id: number, phone: string | null, entry: AuditEntry) => usersRepo.deleteAccount(id, phone, [auditRepo.add(entry)]),
};
