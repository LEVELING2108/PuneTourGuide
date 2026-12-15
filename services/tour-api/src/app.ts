import express, { Request, Response } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import compression from 'compression';
import cookieParser from 'cookie-parser';
import path from 'path';
import fs from 'fs';
import { createHash } from 'crypto';
import { env } from './config/env';
import { errorHandler } from './middleware/errorHandler';
import v1 from './v1';
import { apiLimit } from './middleware/limits';
import { httpLogger } from './lib/logger';
import { adminSite } from './lib/adminSite';
import { landingSite } from './lib/landingSite';
import { forbidden } from './lib/errors';
import { trafficCounter } from './v1/admin/traffic';

const app = express();

// The built web app, served from here in production (same origin as the API)
const distPath = path.resolve(__dirname, '../../../apps/web/dist');
const serveWeb = env.isProd && fs.existsSync(distPath);

/**
 * Hashes of index.html's inline scripts (the theme-before-paint snippet), so the CSP can allow
 * exactly those instead of 'unsafe-inline'. Read from the build, so they always match it.
 */
function inlineScriptHashes() {
  if (!serveWeb) return [];
  // Browsers hash the script after turning CRLF into LF (HTML input normalisation)
  const html = fs.readFileSync(path.join(distPath, 'index.html'), 'utf8').replace(/\r\n?/g, '\n');
  return [...html.matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/g)].map(
    (m) => `'sha256-${createHash('sha256').update(m[1]).digest('base64')}'`
  );
}

const tileOrigins = env.MAP_TILE_ORIGINS.split(',').map((o) => o.trim()).filter(Boolean);

/** The safety service's own origin, when it is not proxied under /safety on this domain. */
function safetyOrigins() {
  if (!env.SAFETY_PUBLIC_URL) return [];
  const u = new URL(env.SAFETY_PUBLIC_URL);
  return [u.origin, `${u.protocol === 'https:' ? 'wss' : 'ws'}://${u.host}`];
}

app.set('trust proxy', 1);
app.use(compression());

// Secure headers with a CSP that allows map tiles and Google sign-in in production (fonts are self-hosted)
app.use(
  helmet({
    contentSecurityPolicy: env.isProd
      ? {
          directives: {
            defaultSrc: ["'self'"],
            // Google Identity Services (sign in with Google) loads a script, a stylesheet and an iframe
            scriptSrc: ["'self'", ...inlineScriptHashes(), 'https://accounts.google.com/gsi/client'],
            styleSrc: ["'self'", "'unsafe-inline'", 'https://accounts.google.com/gsi/style'],
            frameSrc: ['https://accounts.google.com/gsi/'],
            fontSrc: ["'self'"],
            // Google place photos: the API redirects to Google's short-lived image URLs
            imgSrc: ["'self'", 'data:', 'blob:', 'https://*.googleusercontent.com', ...tileOrigins],
            // Tiles also appear here: offline packs download them with fetch()
            connectSrc: ["'self'", 'https://accounts.google.com/gsi/', 'wss:', 'https://*.sentry.io', ...tileOrigins, ...safetyOrigins()],
            workerSrc: ["'self'"],
            manifestSrc: ["'self'"],
          },
        }
      : false,
    // Map tile keys (MapTiler) are locked to our domain and checked against the Referer, so send
    // the origin (never the path or query) on cross-site requests. Helmet's default sends nothing,
    // which would blank the map.
    referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
    // Sign in with Google opens a popup that hands the sign-in back to this page. Helmet's default
    // (same-origin) cuts that link, so the popup stays blank after the user allows access.
    crossOriginOpenerPolicy: { policy: 'same-origin-allow-popups' },
  })
);

/** The admin console calls the API from its own host; browsers send that Origin even on same-origin POSTs. */
export const withAdminOrigin = (origins: string[], adminHost?: string) =>
  adminHost && !origins.includes(`https://${adminHost}`) ? [...origins, `https://${adminHost}`] : origins;

const allowedOrigins = withAdminOrigin(
  env.CORS_ORIGINS
    ? env.CORS_ORIGINS.split(',').map((o) => o.trim())
    : ['http://localhost:5050', 'http://127.0.0.1:5050', 'http://localhost:5173', 'http://127.0.0.1:5173'],
  env.ADMIN_HOST
);

/**
 * Browser calls from other sites are refused in production. Any site or bot can send a foreign
 * Origin, so it is a 403, not a server error (no Sentry alert for something outsiders control).
 */
export const corsOrigin =
  (allowed: string[], strict: boolean) => (origin: string | undefined, callback: (err: Error | null, allow?: boolean) => void) =>
    !origin || allowed.includes(origin) || !strict ? callback(null, true) : callback(forbidden('ORIGIN_NOT_ALLOWED', 'This site may not call the API'));

app.use(cors({ origin: corsOrigin(allowedOrigins, env.isProd), credentials: true }));

app.use(express.json({ limit: '1mb' }));
app.use(cookieParser());

// Request log: id, method, path and status only. Bodies can hold passwords, OTPs or medical data.
app.use(httpLogger);

// Stable download link for the Android app (QR codes, the landing page): the latest published APK
app.get('/android', (_req: Request, res: Response) => {
  res.setHeader('Cache-Control', 'no-store');
  res.redirect(302, `${env.ANDROID_RELEASE_URL}/pune-explorer.apk`);
});

// Landing page on its own host; old app links there move to the app host (docs/LAUNCH_SETUP.md step 24)
const landingDir = path.resolve(__dirname, '../../../apps/landing');
if (env.LANDING_HOST && fs.existsSync(landingDir)) {
  app.use(landingSite({ host: env.LANDING_HOST, appUrl: env.APP_URL, dir: landingDir }));
}

// Admin console on its own host (docs/LAUNCH_SETUP.md step 26); never served on the app or landing host
const adminDir = path.resolve(__dirname, '../../../apps/admin/dist');
if (env.ADMIN_HOST && fs.existsSync(adminDir)) {
  if (env.ADMIN_HOST === env.LANDING_HOST || env.ADMIN_HOST === new URL(env.APP_URL).hostname) {
    throw new Error('ADMIN_HOST must be a host of its own, not the app or landing host');
  }
  app.use(adminSite({ host: env.ADMIN_HOST, dir: adminDir }));
}

// Pune Explorer API. Traffic is counted by route pattern for the admin console (no IPs kept).
app.use('/api/v1', trafficCounter, apiLimit, v1);

app.get('/api/health', (_req: Request, res: Response) => {
  res.json({ status: 'ok', message: 'Pune Explorer Tour API is running' });
});

// Serve the built web app in production when it sits next to the API.
// Hashed files under /assets never change: cache for a year. Everything else (index.html, sw.js,
// manifest) must be re-checked on every visit, or phones keep running an old release.
if (serveWeb) {
  app.use(
    express.static(distPath, {
      index: false,
      setHeaders: (res, file) => {
        const immutable = file.includes(`${path.sep}assets${path.sep}`);
        res.setHeader('Cache-Control', immutable ? 'public, max-age=31536000, immutable' : 'no-cache');
      },
    })
  );
  app.get(/.*/, (req: Request, res: Response) => {
    if (!req.path.startsWith('/api/')) {
      res.setHeader('Cache-Control', 'no-cache');
      res.sendFile(path.join(distPath, 'index.html'));
    } else {
      res.status(404).json({ error: 'API endpoint not found' });
    }
  });
} else {
  app.get(/.*/, (req: Request, res: Response) => {
    if (req.path.startsWith('/api/')) {
      res.status(404).json({ error: 'API endpoint not found' });
    } else {
      res.send(`Pune Explorer Tour API is running (${env.isProd ? 'Production' : 'Development'} API-only mode)`);
    }
  });
}

// Errors thrown before a router (e.g. malformed JSON)
app.use(errorHandler);

export default app;
