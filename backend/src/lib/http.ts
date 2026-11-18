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
export function currentUser(request: Request): AuthUser {
  if (!request.user) throw ApiError.unauthorized();
  return request.user;
}

/** Input parsed by the validate() middleware. */
export function validBody<T>(request: Request): T {
  return request.valid.body as T;
}
export function validQuery<T>(request: Request): T {
  return request.valid.query as T;
}
export function validParams<T>(request: Request): T {
  return request.valid.params as T;
}

export type IdParams = { id: string };

// ─── Response ────────────────────────────────────────────────────────────────

export function sendSuccessResponse<T>(response: Response, data: T, message = "OK", statusCode = 200) {
  return response.status(statusCode).json({ success: true, message, data });
}

export function sendCreatedResponse<T>(response: Response, data: T, message = "Created") {
  return sendSuccessResponse(response, data, message, 201);
}

/** A page of results plus `meta` (and any extra top-level fields, such as list totals). */
export function sendPaginatedResponse<T>(
  response: Response,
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
  return response.status(200).json({ success: true, message, data, meta, ...extra });
}
