import type { RequestHandler } from "express";
import type { ZodType } from "zod";
import { ApiError, type FieldError } from "../lib/http.js";
import { uuidParam } from "../lib/validation.js";

interface Schemas {
  body?: ZodType;
  query?: ZodType;
  params?: ZodType;
}

/**
 * Validates and normalizes request input. Parsed values are exposed on req.valid
 * (Express 5 makes req.query read-only, so we never mutate the originals).
 */
export function validate(schemas: Schemas): RequestHandler {
  return (req, _res, next) => {
    req.valid ??= {};
    const errors: FieldError[] = [];
    for (const key of ["params", "query", "body"] as const) {
      const schema = schemas[key];
      if (!schema) continue;
      const result = schema.safeParse(req[key] ?? {});
      if (result.success) {
        req.valid[key] = result.data;
      } else {
        for (const issue of result.error.issues) {
          errors.push({
            field: issue.path.length ? issue.path.join(".") : key,
            message: issue.message,
          });
        }
      }
    }
    if (errors.length) return next(ApiError.unprocessable("Validation failed", errors));
    next();
  };
}

/** Shortcut for the common `/:id` routes. */
export const validateId = validate({ params: uuidParam });
