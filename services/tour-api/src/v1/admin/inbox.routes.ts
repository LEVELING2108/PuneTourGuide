import { Router } from 'express';
import type { z } from 'zod';
import { handle, ok } from '../../lib/http';
import { adminSearchLimit } from '../../middleware/limits';
import { input, validate } from '../../middleware/validate';
import { searchQuery } from './admin.schemas';
import { inboxService } from './inbox.service';
import { currentAdmin, currentPermissions } from './middleware';

/**
 * The bell and the search box (A6b). Any signed-in admin may call them; what comes back is cut
 * to their role, and every link still checks the role again.
 */
const router = Router();

router.get(
  '/notifications',
  handle(async (_req, res) => {
    res.set('Cache-Control', 'no-store');
    return ok(res, await inboxService.list(currentAdmin(res).id, currentPermissions(res)));
  })
);

router.post(
  '/notifications/seen',
  handle(async (_req, res) => ok(res, await inboxService.markSeen(currentAdmin(res).id)))
);

router.get(
  '/search',
  adminSearchLimit,
  validate({ query: searchQuery }),
  handle(async (_req, res) => {
    const { q, actions } = input<unknown, z.infer<typeof searchQuery>>(res).query;
    res.set('Cache-Control', 'no-store');
    return ok(res, await inboxService.search(q, actions, currentPermissions(res)));
  })
);

export default router;
