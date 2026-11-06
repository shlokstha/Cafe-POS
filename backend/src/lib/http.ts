import type { Request, Response } from "express";
import type { AuthUser } from "../types.js";

// ─── Errors ──────────────────────────────────────────────────────────────────

export interface FieldError {
  field: string;
  message: string;
}

/** An error that is safe to show to API clients. Throw it anywhere; the error middleware formats it. */
export class ApiError extends Error {
  constructor(
    public readonly statusCode: number,
    message: string,
    public readonly errors?: FieldError[],
    public readonly code?: string,
  ) {
    super(message);
    this.name = "ApiError";
  }

  static badRequest(message: string, errors?: FieldError[]) {
    return new ApiError(400, message, errors);
  }
  static unauthorized(message = "Authentication required") {
    return new ApiError(401, message, undefined, "UNAUTHENTICATED");
  }
  static forbidden(message = "You do not have permission to perform this action") {
    return new ApiError(403, message, undefined, "FORBIDDEN");
  }
  static notFound(resource = "Resource") {
    return new ApiError(404, `${resource} not found`, undefined, "NOT_FOUND");
  }
  static conflict(message: string, errors?: FieldError[]) {
    return new ApiError(409, message, errors, "CONFLICT");
  }
  static unprocessable(message: string, errors?: FieldError[]) {
    return new ApiError(422, message, errors, "UNPROCESSABLE");
  }
}

// ─── Request ─────────────────────────────────────────────────────────────────

/** The signed-in user; only call this behind authenticate(). */
export function currentUser(req: Request): AuthUser {
  if (!req.user) throw ApiError.unauthorized();
  return req.user;
}

/** Input parsed by the validate() middleware. */
export function validBody<T>(req: Request): T {
  return req.valid.body as T;
}
export function validQuery<T>(req: Request): T {
  return req.valid.query as T;
}
export function validParams<T>(req: Request): T {
  return req.valid.params as T;
}

export type IdParams = { id: string };

// ─── Response ────────────────────────────────────────────────────────────────

export function sendSuccess<T>(res: Response, data: T, message = "OK", status = 200) {
  return res.status(status).json({ success: true, message, data });
}

export function sendCreated<T>(res: Response, data: T, message = "Created") {
  return sendSuccess(res, data, message, 201);
}

/** A page of results plus `meta` (and any extra top-level fields, such as list totals). */
export function sendPage<T>(
  res: Response,
  data: T[],
  total: number,
  query: { page: number; limit: number },
  message: string,
  extra: Record<string, unknown> = {},
) {
  const meta = {
    page: query.page,
    limit: query.limit,
    total,
    totalPages: Math.ceil(total / query.limit),
  };
  return res.status(200).json({ success: true, message, data, meta, ...extra });
}
