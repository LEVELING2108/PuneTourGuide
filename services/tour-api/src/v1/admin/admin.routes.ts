import { Router, type Request, type Response } from 'express';
import type { z } from 'zod';
import { handle, ok } from '../../lib/http';
import { adminApiLimit, adminCodeLimit, adminLoginLimit, adminRefreshLimit, adminSetupLimit } from '../../middleware/limits';
import { input, validate } from '../../middleware/validate';
import { adminLoginSchema, adminSetupFinishSchema, adminSetupStartSchema, adminTwoStepSchema } from './admin.schemas';
import { adminAuthService, toAdminDto, type AdminSession, type RequestCtx } from './adminAuth.service';
import { ADMIN_REFRESH_COOKIE, clearAdminRefreshCookie, setAdminRefreshCookie } from './adminTokens';
import { adminEnabled, currentAdmin, currentPermissions, guardAdminResponses, requireAdmin } from './middleware';
import dataRoutes from './data.routes';
import userActionsRoutes from './userActions.routes';
import placesRoutes from './adminPlaces.routes';
import teamRoutes from './adminTeam.routes';
import inboxRoutes from './inbox.routes';

/**
 * /api/v1/admin: the admin console's API (design-kit/kaach/admin/docs/ADMIN.md §6).
 * Every route: adminEnabled → guardAdminResponses → rate limit → (requireAdmin → requirePermission)
 * → validate → service. No route here reads locations, emergency contacts or medical details.
 */
const router = Router();

router.use(adminEnabled, guardAdminResponses);

const ctx = (req: Request): RequestCtx => ({ ip: req.ip ?? null, userAgent: req.get('user-agent') ?? null });

/** The refresh token only ever travels in an httpOnly cookie; the access token stays in memory. */
function sendSession(res: Response, s: AdminSession) {
  setAdminRefreshCookie(res, s.refreshToken, s.refreshExpires);
  return ok(res, { admin: s.admin, accessToken: s.accessToken, sessionExpiresAt: s.refreshExpires.toISOString() });
}

const refreshCookie = (req: Request) => req.cookies?.[ADMIN_REFRESH_COOKIE] as string | undefined;

// ── Sign-in: password, then the 2-step code ─────────────────────
router.post(
  '/auth/login',
  adminLoginLimit,
  validate({ body: adminLoginSchema }),
  handle(async (req, res) => {
    const { email, password } = input<z.infer<typeof adminLoginSchema>>(res).body;
    return ok(res, await adminAuthService.login(email, password, ctx(req)));
  })
);

router.post(
  '/auth/2fa',
  adminCodeLimit,
  validate({ body: adminTwoStepSchema }),
  handle(async (req, res) => {
    const { ticket, code } = input<z.infer<typeof adminTwoStepSchema>>(res).body;
    return sendSession(res, await adminAuthService.verifyTwoStep(ticket, code, ctx(req)));
  })
);

router.post(
  '/auth/refresh',
  adminRefreshLimit,
  handle(async (req, res) => {
    try {
      return sendSession(res, await adminAuthService.refresh(refreshCookie(req)));
    } catch (err) {
      clearAdminRefreshCookie(res);
      throw err;
    }
  })
);

router.post(
  '/auth/logout',
  requireAdmin,
  handle(async (req, res) => {
    await adminAuthService.logout(currentAdmin(res).id, refreshCookie(req), ctx(req));
    clearAdminRefreshCookie(res);
    return ok(res, { signedOut: true });
  })
);

// ── First sign-in from a setup link ─────────────────────────────
router.post(
  '/auth/setup/start',
  adminSetupLimit,
  validate({ body: adminSetupStartSchema }),
  handle(async (_req, res) => ok(res, await adminAuthService.startSetup(input<z.infer<typeof adminSetupStartSchema>>(res).body.token)))
);

router.post(
  '/auth/setup/finish',
  adminSetupLimit,
  validate({ body: adminSetupFinishSchema }),
  handle(async (req, res) => {
    const { token, password, code } = input<z.infer<typeof adminSetupFinishSchema>>(res).body;
    return sendSession(res, await adminAuthService.finishSetup(token, password, code, ctx(req)));
  })
);

// ── Signed in ───────────────────────────────────────────────────
router.get(
  '/me',
  requireAdmin,
  adminApiLimit,
  handle(async (_req, res) => ok(res, toAdminDto(currentAdmin(res), currentPermissions(res))))
);

// Everything below needs a signed-in admin
router.use(requireAdmin, adminApiLimit);
// Read-only pages (Overview, Users, Safety, System, Audit)
router.use(dataRoutes);
// Reveal, password reset, sign-out, suspend, restore, export, delete
router.use(userActionsRoutes);
// Places & data: list, edit, add, publish, hide, show
router.use(placesRoutes);
// Admins and roles: invite, change, disable, edit what a role can do (Owner only)
router.use(teamRoutes);
// Bell and search (A6b)
router.use(inboxRoutes);

export default router;
