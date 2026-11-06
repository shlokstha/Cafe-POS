import type { RequestHandler } from "express";
import { hasPermission, type Permission } from "../config.js";
import { ApiError } from "../lib/http.js";
import { SESSION_COOKIE, sessionService } from "../lib/session.js";

/** Resolves the session cookie into req.user; rejects with 401 when absent or expired. */
export const authenticate: RequestHandler = async (req, _res, next) => {
  const token: string | undefined = req.cookies?.[SESSION_COOKIE];
  if (!token) return next(ApiError.unauthorized());
  const user = await sessionService.resolve(token);
  if (!user) return next(ApiError.unauthorized("Your session has expired. Please sign in again."));
  req.user = user;
  next();
};

/** Requires every listed permission. Enforced server-side regardless of UI state. */
export function authorize(...permissions: Permission[]): RequestHandler {
  return (req, _res, next) => {
    const user = req.user;
    if (!user) return next(ApiError.unauthorized());
    const missing = permissions.filter((p) => !hasPermission(user.role, p));
    if (missing.length) return next(ApiError.forbidden());
    next();
  };
}

/** Blocks users who must change a temporary password from everything else. */
export const requirePasswordCurrent: RequestHandler = (req, _res, next) => {
  if (req.user?.mustChangePassword) {
    return next(
      new ApiError(
        403,
        "You must change your password before continuing",
        undefined,
        "PASSWORD_CHANGE_REQUIRED",
      ),
    );
  }
  next();
};
