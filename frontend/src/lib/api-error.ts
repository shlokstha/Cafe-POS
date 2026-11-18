import { AxiosError } from "axios";

export interface FieldError {
  field: string;
  message: string;
}

/** Normalized error shape for every failed API call. */
export class AppError extends Error {
  constructor(
    message: string,
    public readonly status: number,
    public readonly code?: string,
    public readonly fieldErrors: FieldError[] = [],
  ) {
    super(message);
    this.name = "AppError";
  }

  get isNetwork() {
    return this.status === 0;
  }
}

interface ApiErrorResponseBody {
  message?: string;
  code?: string;
  errors?: FieldError[];
}

export function toAppError(error: unknown): AppError {
  if (error instanceof AppError) return error;
  if (error instanceof AxiosError) {
    if (error.code === "ERR_CANCELED") return new AppError("Request cancelled", 0, "CANCELLED");
    if (!error.response) {
      return new AppError(
        error.code === "ECONNABORTED"
          ? "The server took too long to respond"
          : "Cannot reach the server. Check your connection.",
        0,
        "NETWORK",
      );
    }
    const responseBody = (error.response.data ?? {}) as ApiErrorResponseBody;
    const status = error.response.status;
    const fallbackMessage = status >= 500 ? "Something went wrong on the server" : "Request failed";
    // Never surface raw server internals; the API already sends safe messages.
    return new AppError(responseBody.message ?? fallbackMessage, status, responseBody.code, responseBody.errors ?? []);
  }
  return new AppError(error instanceof Error ? error.message : "Unexpected error", 0);
}
