/* GET /health: what Uptime Kuma checks every 60 s. Public, no personal data, cheap (no heavy queries).
 * 200 when everything is up, 503 with the failing parts otherwise. */
import { Router } from "express";
import { prisma } from "./db";
import { redis } from "./redis";

export const health = Router();

async function timed<T>(fn: () => Promise<T>, ms = 2000): Promise<{ ok: boolean; ms: number }> {
  const t0 = Date.now();
  try {
    await Promise.race([fn(), new Promise((_, rej) => setTimeout(() => rej(new Error("timeout")), ms))]);
    return { ok: true, ms: Date.now() - t0 };
  } catch {
    return { ok: false, ms: Date.now() - t0 };
  }
}

health.get("/health", async (_req, res) => {
  const osrm = process.env.OSRM_URL;
  const [db, cache, routing] = await Promise.all([
    timed(() => prisma.$queryRaw`SELECT 1`),
    timed(() => redis.ping()),
    osrm ? timed(() => fetch(`${osrm}/route/v1/foot/73.8567,18.5196;73.8553,18.5195?overview=false`).then((r) => { if (!r.ok) throw new Error(); })) : Promise.resolve({ ok: true, ms: 0 }),
  ]);
  const checks = { postgres: db, redis: cache, osrm: routing };
  const ok = Object.values(checks).every((c) => c.ok);
  res.status(ok ? 200 : 503).json({ ok, checks, version: process.env.APP_VERSION ?? "dev" });
});
