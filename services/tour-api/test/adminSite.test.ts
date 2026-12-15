import express from 'express';
import fs from 'fs';
import os from 'os';
import path from 'path';
import request from 'supertest';
import { afterAll, describe, expect, it } from 'vitest';
import { adminSite } from '../src/lib/adminSite';

// A stand-in build: the real apps/admin/dist only exists after `npm run build`
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'admin-dist-'));
fs.mkdirSync(path.join(dir, 'assets'));
fs.writeFileSync(path.join(dir, 'index.html'), '<!doctype html><title>Pune Explorer admin</title><div id="root"></div>');
fs.writeFileSync(path.join(dir, 'assets', 'index-abc123.js'), 'console.log(1)');
fs.writeFileSync(path.join(dir, 'robots.txt'), 'User-agent: *\nDisallow: /\n');
afterAll(() => fs.rmSync(dir, { recursive: true, force: true }));

const site = express();
site.use(adminSite({ host: 'admin.puneexplorer.dev', dir }));
site.use((req, res) => res.json({ reachedApp: true, path: req.path }));

const get = (p: string, host = 'admin.puneexplorer.dev') => request(site).get(p).set('Host', host);

describe('admin host', () => {
  it('serves the console page for every page path, never cached and never indexed', async () => {
    for (const p of ['/', '/signin', '/setup', '/users/12', '/safety/sos/3']) {
      const r = await get(p);
      expect(r.status).toBe(200);
      expect(r.text).toContain('Pune Explorer admin');
      expect(r.headers['cache-control']).toBe('no-store');
      expect(r.headers['x-robots-tag']).toBe('noindex, nofollow');
    }
  });

  it('caches hashed assets for a year and re-checks the rest', async () => {
    const js = await get('/assets/index-abc123.js');
    expect(js.status).toBe(200);
    expect(js.headers['cache-control']).toContain('immutable');
    expect((await get('/robots.txt')).headers['cache-control']).toBe('no-cache');
  });

  it('answers 404 for a missing file instead of the page', async () => {
    const r = await get('/assets/index-old.js');
    expect(r.status).toBe(404);
    expect(r.text).not.toContain('Pune Explorer admin');
  });

  it('keeps the API on the admin host, so the console calls its own origin', async () => {
    const r = await get('/api/v1/admin/me');
    expect(r.body).toEqual({ reachedApp: true, path: '/api/v1/admin/me' });
    expect(r.headers['x-robots-tag']).toBe('noindex, nofollow');
    const post = await request(site).post('/api/v1/admin/auth/login').set('Host', 'admin.puneexplorer.dev').send({});
    expect(post.body.reachedApp).toBe(true);
  });

  it('never shows the console on other hosts', async () => {
    for (const host of ['app.puneexplorer.dev', 'puneexplorer.dev']) {
      const r = await get('/', host);
      expect(r.body).toEqual({ reachedApp: true, path: '/' });
      expect(r.headers['x-robots-tag']).toBeUndefined();
    }
  });
});
