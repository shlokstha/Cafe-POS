import type { RequestHandler } from "express";
import { hasPermission, type Permission } from "../config.js";
import { ApiError } from "../lib/http.js";
import { SESSION_COOKIE, sessionService } from "../lib/session.js";

/** Resolves the session cookie into req.user; rejects with 401 when absent or expired. */
export const authenticate: RequestHandler = async (request, _response, next) => {
  const token: string | undefined = request.cookies?.[SESSION_COOKIE];
  if (!token) return next(ApiError.unauthorized());
  const user = await sessionService.resolve(token);
  if (!user) return next(ApiError.unauthorized("Your session has expired. Please sign in again."));
  request.user = user;
  next();
};

/** Requires every listed permission. Enforced server-side regardless of UI state. */
export function authorize(...permissions: Permission[]): RequestHandler {
  return (request, _response, next) => {
    const user = request.user;
    if (!user) return next(ApiError.unauthorized());
    const missingPermissions = permissions.filter((permission) => !hasPermission(user.role, permission));
    if (missingPermissions.length) return next(ApiError.forbidden());
    next();
  };
}

/** Blocks users who must change a temporary password from everything else. */
export const requirePasswordCurrent: RequestHandler = (request, _response, next) => {
  if (request.user?.mustChangePassword) {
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
