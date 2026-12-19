import { Router } from 'express';
import type { z } from 'zod';
import { created, handle, ok } from '../../lib/http';
import { idParam, input, validate } from '../../middleware/validate';
import { placeCreateBody, placePatchBody, placesQuery, placeStatusBody } from './admin.schemas';
import { auditEntry, requirePermission } from './middleware';
import { adminPlacesService } from './adminPlaces.service';

/**
 * Places & data (A5a). Editing needs places.edit (Owner, Admin, Support); adding, publishing,
 * hiding and showing need places.manage (Owner, Admin). Every change is in the audit log; reads
 * are not, because place data is public.
 * Mounted by admin.routes.ts after adminEnabled, guardAdminResponses and requireAdmin.
 */
const router = Router();

type Id = { id: number };

router.get(
  '/places',
  requirePermission('places.edit'),
  validate({ query: placesQuery }),
  handle(async (_req, res) => ok(res, await adminPlacesService.list(input<unknown, z.infer<typeof placesQuery>>(res).query)))
);

router.get(
  '/places/:id',
  requirePermission('places.edit'),
  validate({ params: idParam }),
  handle(async (_req, res) => ok(res, await adminPlacesService.detail(input<unknown, unknown, Id>(res).params.id)))
);

router.post(
  '/places',
  requirePermission('places.manage'),
  validate({ body: placeCreateBody }),
  handle(async (req, res) => {
    const body = input<z.infer<typeof placeCreateBody>>(res).body;
    const place = await adminPlacesService.create(body, (id) => auditEntry(req, res, { action: 'place.create', targetType: 'place', targetId: id, meta: { name: body.name } }));
    return created(res, place);
  })
);

router.patch(
  '/places/:id',
  requirePermission('places.edit'),
  validate({ params: idParam, body: placePatchBody }),
  handle(async (req, res) => {
    const { body, params } = input<z.infer<typeof placePatchBody>, unknown, Id>(res);
    return ok(res, await adminPlacesService.update(params.id, body, (meta) => auditEntry(req, res, { action: 'place.edit', targetType: 'place', targetId: params.id, meta })));
  })
);

for (const action of ['publish', 'hide', 'show'] as const) {
  router.post(
    `/places/:id/${action}`,
    requirePermission('places.manage'),
    validate({ params: idParam, body: placeStatusBody }),
    handle(async (req, res) => {
      const { body, params } = input<z.infer<typeof placeStatusBody>, unknown, Id>(res);
      const entry = auditEntry(req, res, { action: `place.${action}`, targetType: 'place', targetId: params.id, meta: body.note ? { note: body.note } : undefined });
      return ok(res, await adminPlacesService.setStatus(params.id, action, entry));
    })
  );
}

router.post(
  '/places/:id/discard',
  requirePermission('places.manage'),
  validate({ params: idParam, body: placeStatusBody }),
  handle(async (req, res) => {
    const { id } = input<unknown, unknown, Id>(res).params;
    return ok(res, await adminPlacesService.discard(id, auditEntry(req, res, { action: 'place.discard', targetType: 'place', targetId: id })));
  })
);

export default router;
