import { Router } from 'express';
import { handle, ok } from '../../lib/http';
import { appConfigLimit } from '../../middleware/limits';
import { appService } from './app.service';

const router = Router();

/** Public, no login: the Android app checks it at start for updates. */
router.get(
  '/',
  appConfigLimit,
  handle(async (_req, res) => {
    res.setHeader('Cache-Control', 'public, max-age=300');
    return ok(res, await appService.config());
  })
);

export default router;
