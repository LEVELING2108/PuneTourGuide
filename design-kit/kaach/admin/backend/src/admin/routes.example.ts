/* Example /admin routes showing the pattern every admin route follows. Adapt names to the real User model.
 * Rules: select only the fields the screen needs; mask contact details; never select location, contacts or medical data. */
import { Router } from "express";
import { prisma } from "../db";
import { audit, requireAdmin, requirePermission } from "./middleware";
import { maskEmail, maskPhone } from "./permissions";

export const admin = Router();
admin.use(requireAdmin);

// Users list: masked email, no phone at all.
admin.get("/users", requirePermission("users.view"), async (req, res) => {
  const q = typeof req.query.q === "string" ? req.query.q.trim() : "";
  const users = await prisma.user.findMany({
    where: q ? { OR: [{ name: { contains: q, mode: "insensitive" } }, { id: q }] } : undefined,
    select: { id: true, name: true, email: true, createdAt: true, lastActiveAt: true, language: true, theme: true },
    orderBy: { lastActiveAt: "desc" },
    take: 50,
  });
  res.json(users.map((u) => ({ ...u, email: maskEmail(u.email) })));
});

// Profile view: masked, and the view itself is audited.
admin.get("/users/:id", requirePermission("users.view"), async (req, res) => {
  const u = await prisma.user.findUnique({
    where: { id: req.params.id },
    select: { id: true, name: true, email: true, phone: true, createdAt: true, language: true, theme: true },
  });
  if (!u) return res.status(404).json({ error: "not_found" });
  await audit(req, { action: "user.view", targetType: "user", targetId: u.id });
  res.json({ ...u, email: maskEmail(u.email), phone: u.phone ? maskPhone(u.phone) : null });
});

// Reveal one field for 60 s. Reason required (requirePermission checks it), audited with the field name only.
admin.post("/users/:id/reveal", requirePermission("users.reveal"), async (req, res) => {
  const field = req.body?.field === "phone" ? "phone" : "email";
  const u = await prisma.user.findUnique({ where: { id: req.params.id }, select: { email: true, phone: true } });
  if (!u) return res.status(404).json({ error: "not_found" });
  await audit(req, { action: "user.reveal", targetType: "user", targetId: req.params.id, field });
  res.json({ field, value: field === "phone" ? u.phone : u.email, expiresInSeconds: 60 });
});

// Suspend: blocks sign-in only. SOS on the phone keeps working (it does not depend on an app session).
admin.post("/users/:id/suspend", requirePermission("users.suspend"), async (req, res) => {
  const days = Number(req.body?.days);
  const until = Number.isFinite(days) && days > 0 ? new Date(Date.now() + days * 86_400_000) : new Date("9999-12-31");
  await prisma.user.update({ where: { id: req.params.id }, data: { suspendedUntil: until, suspendReason: String(req.body.reason) } });
  await audit(req, { action: "user.suspend", targetType: "user", targetId: req.params.id, meta: { until } });
  res.json({ ok: true, until });
});
