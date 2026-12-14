/* Express middleware for /admin routes: admin session check, permission check, reason check, audit logging.
 * Assumes the admin's JWT is separate from the user app's (own secret ADMIN_JWT_SECRET, short expiry, 2-step passed). */
import type { NextFunction, Request, Response } from "express";
import jwt from "jsonwebtoken";
import { prisma } from "../db";
import { can, NEEDS_REASON, type AdminRole, type Permission } from "./permissions";

export interface AdminClaims {
  sub: string;          // AdminUser.id
  role: AdminRole;
  mfa: true;            // set only after the 2-step code was verified
}

declare module "express-serve-static-core" {
  interface Request {
    admin?: AdminClaims;
  }
}

export function requireAdmin(req: Request, res: Response, next: NextFunction) {
  const token = req.headers.authorization?.replace(/^Bearer /, "");
  const secret = process.env.ADMIN_JWT_SECRET;
  if (!token || !secret) return res.status(401).json({ error: "admin_auth_required" });
  try {
    const claims = jwt.verify(token, secret) as AdminClaims;
    if (claims.mfa !== true) return res.status(401).json({ error: "two_step_required" });
    req.admin = claims;
    return next();
  } catch {
    return res.status(401).json({ error: "admin_auth_required" });
  }
}

export function requirePermission(perm: Permission) {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.admin || !can(req.admin.role, perm)) return res.status(403).json({ error: "forbidden", perm });
    if (NEEDS_REASON.includes(perm)) {
      const reason = typeof req.body?.reason === "string" ? req.body.reason.trim() : "";
      if (reason.length < 4) return res.status(400).json({ error: "reason_required" });
    }
    return next();
  };
}

/** Write one audit row. Call it in the route after the action succeeds (and for every profile view). */
export async function audit(
  req: Request,
  entry: { action: string; targetType: string; targetId?: string; field?: string; meta?: Record<string, unknown> },
) {
  if (!req.admin) return;
  await prisma.auditLog.create({
    data: {
      adminId: req.admin.sub,
      action: entry.action,
      targetType: entry.targetType,
      targetId: entry.targetId,
      field: entry.field,
      reason: typeof req.body?.reason === "string" ? req.body.reason.trim() : undefined,
      ip: req.ip,
      userAgent: req.get("user-agent")?.slice(0, 200),
      meta: entry.meta as object | undefined,
    },
  });
}
