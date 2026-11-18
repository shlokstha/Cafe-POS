import type { RequestHandler } from "express";
import type { ZodType } from "zod";
import { ApiError, type FieldError } from "../lib/http.js";
import { uuidParam } from "../lib/validation.js";

interface RequestValidationSchemas {
  body?: ZodType;
  query?: ZodType;
  params?: ZodType;
}

/**
 * Validates and normalizes request input. Parsed values are exposed on req.valid
 * (Express 5 makes req.query read-only, so we never mutate the originals).
 */
export function validate(schemas: RequestValidationSchemas): RequestHandler {
  return (request, _response, next) => {
    request.valid ??= {};
    const errors: FieldError[] = [];
    for (const requestPart of ["params", "query", "body"] as const) {
      const schema = schemas[requestPart];
      if (!schema) continue;
      const validationResult = schema.safeParse(request[requestPart] ?? {});
      if (validationResult.success) {
        request.valid[requestPart] = validationResult.data;
      } else {
        for (const issue of validationResult.error.issues) {
          errors.push({
            field: issue.path.length ? issue.path.join(".") : requestPart,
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
