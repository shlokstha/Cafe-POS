import type { Request, Response } from "express";
import { prisma } from "../db.js";
import { audit, recordAudit } from "../lib/audit.js";
import { ApiError, currentUser, sendSuccessResponse, validBody } from "../lib/http.js";
import { burnPasswordCheck, hashPassword, verifyPassword } from "../lib/password.js";
import { SESSION_COOKIE, sessionCookieOptions, sessionService } from "../lib/session.js";
import { toSessionUser, type ChangePasswordInput, type LoginInput } from "../models/auth.model.js";
import { SETTINGS_ID } from "../models/settings.model.js";

/** Only the display name is public; business settings remain session-protected. */
export async function getBranding(_request: Request, response: Response) {
  const settings = await prisma.businessSetting.findUnique({
    where: { id: SETTINGS_ID },
    select: { businessName: true },
  });
  response.setHeader("Cache-Control", "no-store");
  sendSuccessResponse(response, { businessName: settings?.businessName ?? "Café POS" }, "Business name retrieved");
}

export async function login(request: Request, response: Response) {
  const input = validBody<LoginInput>(request);
  const user = await prisma.user.findUnique({ where: { email: input.email } });
  const invalidCredentialsError = ApiError.unauthorized("Invalid email or password");

  if (!user) {
    await burnPasswordCheck(input.password);
    await recordAudit({
      actorId: null,
      action: "auth.login_failed",
      entityType: "User",
      metadata: { reason: "unknown_email" },
      ipAddress: request.ip,
    });
    throw invalidCredentialsError;
  }
  const passwordMatches = await verifyPassword(input.password, user.passwordHash);
  if (!passwordMatches || !user.isActive) {
    await recordAudit({
      actorId: user.id,
      action: "auth.login_failed",
      entityType: "User",
      entityId: user.id,
      metadata: { reason: passwordMatches ? "inactive" : "bad_password" },
      ipAddress: request.ip,
    });
    throw passwordMatches ? ApiError.forbidden("This account has been deactivated") : invalidCredentialsError;
  }

  const sessionToken = await sessionService.create(user.id, {
    ip: request.ip,
    userAgent: request.get("user-agent"),
  });
  await prisma.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } });
  await recordAudit({
    actorId: user.id,
    action: "auth.login",
    entityType: "User",
    entityId: user.id,
    ipAddress: request.ip,
  });
  response.cookie(SESSION_COOKIE, sessionToken, sessionCookieOptions());
  sendSuccessResponse(response, toSessionUser(user), "Signed in successfully");
}

export async function logout(request: Request, response: Response) {
  await sessionService.revoke(currentUser(request).sessionId);
  const { maxAge: _maxAge, ...clearCookieOptions } = sessionCookieOptions();
  response.clearCookie(SESSION_COOKIE, clearCookieOptions);
  sendSuccessResponse(response, null, "Signed out");
}

export async function getCurrentUser(request: Request, response: Response) {
  sendSuccessResponse(response, toSessionUser(currentUser(request)), "Current user");
}

export async function changePassword(request: Request, response: Response) {
  const actor = currentUser(request);
  const input = validBody<ChangePasswordInput>(request);
  const user = await prisma.user.findUniqueOrThrow({ where: { id: actor.id } });

  if (!(await verifyPassword(input.currentPassword, user.passwordHash))) {
    throw ApiError.unprocessable("Validation failed", [
      { field: "currentPassword", message: "Current password is incorrect" },
    ]);
  }
  const updatedUser = await prisma.user.update({
    where: { id: actor.id },
    data: { passwordHash: await hashPassword(input.newPassword) },
  });
  // Sign out every other device.
  await sessionService.revokeAllForUser(actor.id, actor.sessionId);
  await audit(request, "auth.password_changed", "User", actor.id);
  sendSuccessResponse(response, toSessionUser(updatedUser), "Password changed successfully");
}
