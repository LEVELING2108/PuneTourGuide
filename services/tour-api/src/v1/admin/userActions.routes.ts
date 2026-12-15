import { Router } from 'express';
import type { z } from 'zod';
import { handle, ok } from '../../lib/http';
import { puneDay } from '../../lib/googleBudget';
import { adminRevealLimit } from '../../middleware/limits';
import { idParam, input, validate } from '../../middleware/validate';
import { deleteUserBody, exportBody, passwordResetBody, reasonBody, restoreBody, revealBody, suspendBody } from './admin.schemas';
import { audit, auditEntry, requirePermission } from './middleware';
import { userActionsService } from './userActions.service';

/**
 * Things admins do to a user's account (A4). Every route needs a written reason
 * (requirePermission) and leaves an audit entry; a revealed value is never written to it.
 * Mounted by admin.routes.ts after adminEnabled, guardAdminResponses and requireAdmin.
 */
const router = Router();

type Id = { id: number };

router.post(
  '/users/export',
  requirePermission('users.export'),
  validate({ body: exportBody }),
  handle(async (req, res) => {
    const filter = input<z.infer<typeof exportBody>>(res).body;
    const { csv, rows, searchedBy } = await userActionsService.exportCsv(filter);
    // What was typed in the search box could be someone's email: only that there was a search is kept
    await audit(req, res, {
      action: 'user.export',
      targetType: 'user',
      field: searchedBy ?? undefined,
      meta: { rows, search: !!filter.q, method: filter.method ?? null, language: filter.language ?? null, status: filter.status ?? null },
    });
    res.set({ 'Content-Disposition': `attachment; filename="pune-explorer-users-${puneDay()}.csv"`, 'Cache-Control': 'no-store', 'X-Row-Count': String(rows) });
    return res.type('text/csv').send(csv);
  })
);

router.post(
  '/users/:id/reveal',
  requirePermission('users.reveal'),
  validate({ params: idParam, body: revealBody }),
  adminRevealLimit,
  handle(async (req, res) => {
    const { body, params } = input<z.infer<typeof revealBody>, unknown, Id>(res);
    const value = await userActionsService.contact(params.id, body.field);
    // Logged before it is shown: if the entry can't be written, nothing is revealed
    await audit(req, res, { action: 'user.reveal', targetType: 'user', targetId: params.id, field: body.field });
    res.set('Cache-Control', 'no-store');
    return ok(res, { field: body.field, value, seconds: 60 });
  })
);

router.post(
  '/users/:id/password-reset',
  requirePermission('users.suspend'),
  validate({ params: idParam, body: passwordResetBody }),
  handle(async (req, res) => {
    const { body, params } = input<z.infer<typeof passwordResetBody>, unknown, Id>(res);
    const user = await userActionsService.assertCanReset(params.id);
    await userActionsService.sendReset(user);
    const entry = { action: 'user.password.reset', targetType: 'user', targetId: params.id, meta: { signOutAll: body.signOutAll } };
    if (body.signOutAll) await userActionsService.signOutAll(params.id, auditEntry(req, res, entry));
    else await audit(req, res, entry);
    return ok(res, { sent: true, signedOut: body.signOutAll });
  })
);

router.post(
  '/users/:id/sign-out',
  requirePermission('users.suspend'),
  validate({ params: idParam, body: reasonBody }),
  handle(async (req, res) => {
    const { id } = input<unknown, unknown, Id>(res).params;
    await userActionsService.signOutAll(id, auditEntry(req, res, { action: 'user.signout', targetType: 'user', targetId: id }));
    return ok(res, { signedOut: true });
  })
);

router.post(
  '/users/:id/suspend',
  requirePermission('users.suspend'),
  validate({ params: idParam, body: suspendBody }),
  handle(async (req, res) => {
    const { body, params } = input<z.infer<typeof suspendBody>, unknown, Id>(res);
    const entry = auditEntry(req, res, { action: 'user.suspend', targetType: 'user', targetId: params.id, meta: { duration: body.duration, message: !!body.message } });
    return ok(res, await userActionsService.suspend(params.id, body, entry));
  })
);

router.post(
  '/users/:id/restore',
  requirePermission('users.suspend'),
  validate({ params: idParam, body: restoreBody }),
  handle(async (req, res) => {
    const { body, params } = input<z.infer<typeof restoreBody>, unknown, Id>(res);
    const entry = auditEntry(req, res, { action: 'user.restore', targetType: 'user', targetId: params.id, meta: { message: !!body.message } });
    return ok(res, await userActionsService.restore(params.id, body.message, entry));
  })
);

router.post(
  '/users/:id/delete',
  requirePermission('users.delete'),
  validate({ params: idParam, body: deleteUserBody }),
  handle(async (req, res) => {
    const { body, params } = input<z.infer<typeof deleteUserBody>, unknown, Id>(res);
    await userActionsService.remove(params.id, body.confirmId, auditEntry(req, res, { action: 'user.delete', targetType: 'user', targetId: params.id }));
    return ok(res, { deleted: true });
  })
);

export default router;
