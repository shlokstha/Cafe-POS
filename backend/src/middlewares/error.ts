import type { ErrorRequestHandler, RequestHandler } from "express";
import { Prisma } from "@prisma/client";
import multer from "multer";
import { isProduction, logger } from "../config.js";
import { ApiError } from "../lib/http.js";

export const notFoundHandler: RequestHandler = (request, _response, next) => {
  next(ApiError.notFound(`Route ${request.method} ${request.path}`));
};

function apiErrorFromPrisma(databaseError: Prisma.PrismaClientKnownRequestError): ApiError {
  switch (databaseError.code) {
    case "P2002": {
      const target = (databaseError.meta?.target as string[] | string | undefined) ?? [];
      const fields = Array.isArray(target) ? target : [target];
      return ApiError.conflict(
        "A record with the same unique value already exists",
        // nameKey is an internal case-insensitive key; forms expose only name.
        fields.map((fieldName) => ({ field: fieldName === "nameKey" ? "name" : fieldName, message: "Must be unique" })),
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

export const errorHandler: ErrorRequestHandler = (requestError, request, response, _next) => {
  let apiError: ApiError;

  if (requestError instanceof ApiError) {
    apiError = requestError;
  } else if (requestError instanceof Prisma.PrismaClientKnownRequestError) {
    apiError = apiErrorFromPrisma(requestError);
  } else if (requestError instanceof multer.MulterError) {
    apiError = ApiError.badRequest(
      requestError.code === "LIMIT_FILE_SIZE" ? "File is too large" : "File upload failed",
    );
  } else if (requestError?.type === "entity.too.large") {
    apiError = new ApiError(413, "Request body is too large");
  } else if (requestError?.type === "entity.parse.failed") {
    apiError = ApiError.badRequest("Malformed JSON body");
  } else {
    apiError = new ApiError(500, "Internal server error");
  }

  if (apiError.statusCode >= 500) {
    logger.error({ err: requestError, path: request.path, method: request.method }, "Unhandled error");
  }

  response.status(apiError.statusCode).json({
    success: false,
    message: apiError.message,
    ...(apiError.code ? { code: apiError.code } : {}),
    ...(apiError.errors?.length ? { errors: apiError.errors } : {}),
    ...(!isProduction && apiError.statusCode >= 500 && requestError instanceof Error
      ? { debug: requestError.message }
      : {}),
  });
};
