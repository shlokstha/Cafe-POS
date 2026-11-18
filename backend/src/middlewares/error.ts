import type { ErrorRequestHandler, RequestHandler } from "express";
import { Prisma } from "@prisma/client";
import multer from "multer";
import { isProduction, logger } from "../config.js";
import { ApiError } from "../lib/http.js";

export const notFoundHandler: RequestHandler = (req, _res, next) => {
  next(ApiError.notFound(`Route ${req.method} ${req.path}`));
};

function fromPrisma(err: Prisma.PrismaClientKnownRequestError): ApiError {
  switch (err.code) {
    case "P2002": {
      const target = (err.meta?.target as string[] | string | undefined) ?? [];
      const fields = Array.isArray(target) ? target : [target];
      return ApiError.conflict(
        "A record with the same unique value already exists",
        // nameKey is an internal case-insensitive key; forms expose only name.
        fields.map((f) => ({ field: f === "nameKey" ? "name" : f, message: "Must be unique" })),
      );
    }
    case "P2025":
      return ApiError.notFound("Record");
    case "P2003":
      return ApiError.conflict("The record is referenced by other data and cannot be changed");
    case "P2034":
      return ApiError.conflict("The record was changed by another request. Please retry.");
    default:
      return new ApiError(500, "Database error");
  }
}

export const errorHandler: ErrorRequestHandler = (err, req, res, _next) => {
  let apiError: ApiError;

  if (err instanceof ApiError) {
    apiError = err;
  } else if (err instanceof Prisma.PrismaClientKnownRequestError) {
    apiError = fromPrisma(err);
  } else if (err instanceof multer.MulterError) {
    apiError = ApiError.badRequest(
      err.code === "LIMIT_FILE_SIZE" ? "File is too large" : "File upload failed",
    );
  } else if (err?.type === "entity.too.large") {
    apiError = new ApiError(413, "Request body is too large");
  } else if (err?.type === "entity.parse.failed") {
    apiError = ApiError.badRequest("Malformed JSON body");
  } else {
    apiError = new ApiError(500, "Internal server error");
  }

  if (apiError.statusCode >= 500) {
    logger.error({ err, path: req.path, method: req.method }, "Unhandled error");
  }

  res.status(apiError.statusCode).json({
    success: false,
    message: apiError.message,
    ...(apiError.code ? { code: apiError.code } : {}),
    ...(apiError.errors?.length ? { errors: apiError.errors } : {}),
    ...(!isProduction && apiError.statusCode >= 500 && err instanceof Error
      ? { debug: err.message }
      : {}),
  });
};
