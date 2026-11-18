import crypto from "node:crypto";
import type { RequestHandler } from "express";
import rateLimit from "express-rate-limit";
import { env } from "../config.js";
import { ApiError } from "../lib/http.js";

// ─── CSRF ────────────────────────────────────────────────────────────────────

export const CSRF_COOKIE = "csrf_token";
export const CSRF_HEADER = "x-csrf-token";
const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

/**
 * Double-submit cookie CSRF protection. A random token is set in a readable cookie;
 * unsafe requests must echo it in the X-CSRF-Token header. Combined with SameSite=Lax
 * session cookies this blocks cross-site form and fetch submissions.
 */
export const csrfProtection: RequestHandler = (request, response, next) => {
  let token: string | undefined = request.cookies?.[CSRF_COOKIE];
  if (!token) {
    token = crypto.randomBytes(32).toString("hex");
    response.cookie(CSRF_COOKIE, token, {
      httpOnly: false,
      sameSite: "lax",
      secure: env.COOKIE_SECURE,
      path: "/",
    });
    request.cookies[CSRF_COOKIE] = token;
  }
  if (SAFE_METHODS.has(request.method)) return next();

  const csrfHeaderToken = request.get(CSRF_HEADER);
  const isCsrfTokenValid =
    typeof csrfHeaderToken === "string" &&
    csrfHeaderToken.length === token.length &&
    crypto.timingSafeEqual(Buffer.from(csrfHeaderToken), Buffer.from(token));
  if (!isCsrfTokenValid) return next(new ApiError(403, "Invalid or missing CSRF token", undefined, "CSRF"));
  next();
};

// ─── Rate limits ─────────────────────────────────────────────────────────────

const rateLimitMessage = { success: false, message: "Too many requests. Please try again later." };

export const apiLimiter = rateLimit({
  windowMs: 60_000,
  limit: 600,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: rateLimitMessage,
});

/** Login: limited per IP+email to slow down credential stuffing. */
export const loginLimiter = rateLimit({
  windowMs: 15 * 60_000,
  limit: 10,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  skipSuccessfulRequests: true,
  keyGenerator: (request) =>
    `${request.ip}:${typeof request.body?.email === "string" ? request.body.email.toLowerCase() : ""}`,
  message: rateLimitMessage,
});

/** Sensitive money/staff operations. */
export const sensitiveLimiter = rateLimit({
  windowMs: 60_000,
  limit: 30,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: rateLimitMessage,
});
