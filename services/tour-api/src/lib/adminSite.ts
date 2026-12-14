import express, { type NextFunction, type Request, type Response } from 'express';
import path from 'path';

type Options = { host: string; dir: string };

/**
 * The admin console (apps/admin) on its own host, e.g. admin.puneexplorer.dev (ADMIN_HOST).
 * - /api stays here, so the console and /api/v1/admin share one origin: the refresh cookie is
 *   SameSite=Strict and never has to cross sites
 * - hashed files under /assets are cached for a year; every other path is the console's page, never cached
 * - nothing on this host is indexed by search engines
 * Other hosts pass straight through: the app and the landing page never serve the console.
 */
export function adminSite({ host, dir }: Options) {
  const page = path.join(dir, 'index.html');
  const files = express.static(dir, {
    index: false,
    redirect: false,
    setHeaders: (res, file) => {
      const hashed = file.includes(`${path.sep}assets${path.sep}`);
      res.setHeader('Cache-Control', hashed ? 'public, max-age=31536000, immutable' : 'no-cache');
    },
  });

  return (req: Request, res: Response, next: NextFunction) => {
    if (req.hostname !== host) return next();
    res.setHeader('X-Robots-Tag', 'noindex, nofollow');
    if (req.path.startsWith('/api/')) return next();
    if (req.method !== 'GET' && req.method !== 'HEAD') return next();
    files(req, res, () => {
      // A missing file (old asset name after a deploy) is a 404, not the page under the wrong type
      if (path.extname(req.path)) return res.status(404).type('text/plain').send('Not found');
      res.setHeader('Cache-Control', 'no-store');
      res.sendFile(page);
    });
  };
}
