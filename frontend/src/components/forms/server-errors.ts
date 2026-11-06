import type { FieldValues, Path, UseFormSetError } from "react-hook-form";
import { AppError } from "@/lib/api-error";

/** Maps API field errors onto react-hook-form fields. Returns true if any were applied. */
export function applyServerErrors<T extends FieldValues>(
  error: unknown,
  setError: UseFormSetError<T>,
) {
  if (!(error instanceof AppError) || !error.fieldErrors.length) return false;
  for (const fe of error.fieldErrors) {
    setError(fe.field as Path<T>, { type: "server", message: fe.message });
  }
  return true;
}
