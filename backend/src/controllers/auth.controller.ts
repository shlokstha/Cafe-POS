import type { Request, Response } from "express";
import { prisma } from "../db.js";
import { audit, recordAudit } from "../lib/audit.js";
import { ApiError, currentUser, sendSuccess, validBody } from "../lib/http.js";
import { burnPasswordCheck, hashPassword, verifyPassword } from "../lib/password.js";
import { SESSION_COOKIE, sessionCookieOptions, sessionService } from "../lib/session.js";
import { toSessionUser, type ChangePasswordInput, type LoginInput } from "../models/auth.model.js";

export async function login(req: Request, res: Response) {
  const input = validBody<LoginInput>(req);
  const user = await prisma.user.findUnique({ where: { email: input.email } });
  const genericError = ApiError.unauthorized("Invalid email or password");

  if (!user) {
    await burnPasswordCheck(input.password);
    await recordAudit({
      actorId: null,
      action: "auth.login_failed",
      entityType: "User",
      metadata: { reason: "unknown_email" },
      ipAddress: req.ip,
    });
    throw genericError;
  }
  const ok = await verifyPassword(input.password, user.passwordHash);
  if (!ok || !user.isActive) {
    await recordAudit({
      actorId: user.id,
      action: "auth.login_failed",
      entityType: "User",
      entityId: user.id,
      metadata: { reason: ok ? "inactive" : "bad_password" },
      ipAddress: req.ip,
    });
    throw ok ? ApiError.forbidden("This account has been deactivated") : genericError;
  }

  const token = await sessionService.create(user.id, {
    ip: req.ip,
    userAgent: req.get("user-agent"),
  });
  await prisma.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } });
  await recordAudit({
    actorId: user.id,
    action: "auth.login",
    entityType: "User",
    entityId: user.id,
    ipAddress: req.ip,
  });
  res.cookie(SESSION_COOKIE, token, sessionCookieOptions());
  sendSuccess(res, toSessionUser(user), "Signed in successfully");
}

export async function logout(req: Request, res: Response) {
  await sessionService.revoke(currentUser(req).sessionId);
  const { maxAge: _maxAge, ...opts } = sessionCookieOptions();
  res.clearCookie(SESSION_COOKIE, opts);
  sendSuccess(res, null, "Signed out");
}

export async function me(req: Request, res: Response) {
  sendSuccess(res, toSessionUser(currentUser(req)), "Current user");
}

export async function changePassword(req: Request, res: Response) {
  const actor = currentUser(req);
  const input = validBody<ChangePasswordInput>(req);
  const user = await prisma.user.findUniqueOrThrow({ where: { id: actor.id } });
  
  if (!(await verifyPassword(input.currentPassword, user.passwordHash))) {
    throw ApiError.unprocessable("Validation failed", [
      { field: "currentPassword", message: "Current password is incorrect" },
    ]);
  }
  const updated = await prisma.user.update({
    where: { id: actor.id },
    data: { passwordHash: await hashPassword(input.newPassword), mustChangePassword: false },
  });
  // Sign out every other device.
  await sessionService.revokeAllForUser(actor.id, actor.sessionId);
  await audit(req, "auth.password_changed", "User", actor.id);
  sendSuccess(res, toSessionUser(updated), "Password changed successfully");
}
