import { Router, type Request, type Response } from 'express';
import type { z } from 'zod';
import { created, handle, ok } from '../../lib/http';
import { adminInviteLimit } from '../../middleware/limits';
import { idParam, input, validate } from '../../middleware/validate';
import { adminDisableBody, adminRoleBody, inviteBody, roleGrantBody, roleParams } from './admin.schemas';
import { adminTeamService } from './adminTeam.service';
import { auditEntry, currentAdmin, requirePermission } from './middleware';

/**
 * Admins and roles (A6a): Owner only (admins.manage can't be given to another role). Every change is
 * saved together with its audit entry. Mounted by admin.routes.ts after requireAdmin.
 */
const router = Router();
const owner = requirePermission('admins.manage');

type Id = { id: number };
const entryFor = (req: Request, res: Response) => (e: Parameters<typeof auditEntry>[2]) => auditEntry(req, res, e);
const idOf = (res: Response) => input<unknown, unknown, Id>(res).params.id;

router.get(
  '/admins',
  owner,
  handle(async (_req, res) => ok(res, await adminTeamService.list()))
);

router.post(
  '/admins',
  owner,
  adminInviteLimit,
  validate({ body: inviteBody }),
  handle(async (req, res) => {
    const r = await adminTeamService.invite(input<z.infer<typeof inviteBody>>(res).body, currentAdmin(res).id, entryFor(req, res));
    res.set('Cache-Control', 'no-store');
    return created(res, r);
  })
);

router.post(
  '/admins/:id/setup-link',
  owner,
  adminInviteLimit,
  validate({ params: idParam }),
  handle(async (req, res) => {
    const r = await adminTeamService.sendLink(idOf(res), entryFor(req, res));
    res.set('Cache-Control', 'no-store');
    return ok(res, r);
  })
);

router.patch(
  '/admins/:id',
  owner,
  validate({ params: idParam, body: adminRoleBody }),
  handle(async (req, res) => ok(res, await adminTeamService.changeRole(idOf(res), input<z.infer<typeof adminRoleBody>>(res).body.role, entryFor(req, res))))
);

router.post(
  '/admins/:id/disable',
  owner,
  validate({ params: idParam, body: adminDisableBody }),
  handle(async (req, res) => ok(res, await adminTeamService.disable(idOf(res), entryFor(req, res))))
);

router.post(
  '/admins/:id/enable',
  owner,
  validate({ params: idParam }),
  handle(async (req, res) => ok(res, await adminTeamService.enable(idOf(res), entryFor(req, res))))
);

router.get(
  '/roles',
  owner,
  handle(async (_req, res) => ok(res, await adminTeamService.roles()))
);

router.patch(
  '/roles/:role',
  owner,
  validate({ params: roleParams, body: roleGrantBody }),
  handle(async (req, res) => {
    const { params, body } = input<z.infer<typeof roleGrantBody>, unknown, z.infer<typeof roleParams>>(res);
    return ok(res, await adminTeamService.saveRole(params.role, body.permissions, currentAdmin(res).id, entryFor(req, res)));
  })
);

export default router;
