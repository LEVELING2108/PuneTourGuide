import { Router } from 'express';
import type { z } from 'zod';
import { handle, ok } from '../../lib/http';
import { adminApiLimit } from '../../middleware/limits';
import { idParam, input, validate } from '../../middleware/validate';
import { auditQuery, overviewQuery, safetyQuery, trafficQuery, usersQuery } from './admin.schemas';
import { dashboardService } from './dashboard.service';
import { audit, requireAdmin, requirePermission } from './middleware';

/**
 * Read-only admin pages (A2): Overview, Users, User detail, Safety, System, traffic, Audit.
 * Mounted under /api/v1/admin after adminEnabled + guardAdminResponses.
 */
const router = Router();

router.use(requireAdmin, adminApiLimit);

type Id = { id: number };

router.get(
  '/overview',
  requirePermission('dashboards.view'),
  validate({ query: overviewQuery }),
  handle(async (_req, res) => {
    const { range, days } = input<unknown, z.infer<typeof overviewQuery>>(res).query;
    return ok(res, await dashboardService.overview(range, days));
  })
);

router.get(
  '/traffic',
  requirePermission('dashboards.view'),
  validate({ query: trafficQuery }),
  handle(async (_req, res) => ok(res, await dashboardService.traffic(input<unknown, z.infer<typeof trafficQuery>>(res).query.range)))
);

// ── Users (contact details masked) ──────────────────────────────
router.get(
  '/users',
  requirePermission('users.view'),
  validate({ query: usersQuery }),
  handle(async (req, res) => {
    const result = await dashboardService.users(input<unknown, z.infer<typeof usersQuery>>(res).query);
    // Finding someone by their email or phone is a use of contact data: logged, field only
    if (result.searchedBy) await audit(req, res, { action: 'user.search', targetType: 'user', field: result.searchedBy, meta: { matches: result.total } });
    return ok(res, { items: result.items, total: result.total, nextCursor: result.nextCursor });
  })
);

router.get(
  '/users/:id',
  requirePermission('users.view'),
  validate({ params: idParam }),
  handle(async (req, res) => {
    const { id } = input<unknown, unknown, Id>(res).params;
    const user = await dashboardService.user(id);
    await audit(req, res, { action: 'user.view', targetType: 'user', targetId: id });
    return ok(res, user);
  })
);

// ── Safety: events and counts, never positions ─────────────────
router.get(
  '/safety',
  requirePermission('dashboards.view'),
  validate({ query: safetyQuery }),
  handle(async (_req, res) => ok(res, await dashboardService.safety(input<unknown, z.infer<typeof safetyQuery>>(res).query.days)))
);

router.get(
  '/safety/sos/:id',
  requirePermission('dashboards.view'),
  validate({ params: idParam }),
  handle(async (req, res) => {
    const { id } = input<unknown, unknown, Id>(res).params;
    const event = await dashboardService.sosEvent(id);
    await audit(req, res, { action: 'sos.view', targetType: 'sos', targetId: id });
    return ok(res, event);
  })
);

router.get(
  '/safety/shares/:id',
  requirePermission('dashboards.view'),
  validate({ params: idParam }),
  handle(async (req, res) => {
    const { id } = input<unknown, unknown, Id>(res).params;
    const share = await dashboardService.share(id);
    await audit(req, res, { action: 'share.view', targetType: 'share', targetId: id });
    return ok(res, share);
  })
);

// ── System ──────────────────────────────────────────────────────
router.get(
  '/system',
  requirePermission('dashboards.view'),
  handle(async (_req, res) => ok(res, await dashboardService.system()))
);

router.get(
  '/jobs/:id',
  requirePermission('dashboards.view'),
  validate({ params: idParam }),
  handle(async (_req, res) => ok(res, await dashboardService.job(input<unknown, unknown, Id>(res).params.id)))
);

// ── Audit log ───────────────────────────────────────────────────
router.get(
  '/audit',
  requirePermission('dashboards.view'),
  validate({ query: auditQuery }),
  handle(async (_req, res) => ok(res, await dashboardService.audit(input<unknown, z.infer<typeof auditQuery>>(res).query)))
);

router.get(
  '/audit/:id',
  requirePermission('dashboards.view'),
  validate({ params: idParam }),
  handle(async (_req, res) => ok(res, await dashboardService.auditEntry(input<unknown, unknown, Id>(res).params.id)))
);

export default router;
