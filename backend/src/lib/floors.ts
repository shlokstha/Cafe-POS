import type { TransactionClient } from "../db.js";
import { ApiError } from "./http.js";

/** Hold the parent lock through the caller's write so deactivation cannot race it. */
export async function assertFloorAssignment(transaction: TransactionClient, section: string | null | undefined, allowInactive = false, fieldName = "section") {
  if (!section) return;
  const floors = await transaction.$queryRaw<{ isActive: boolean }[]>`
    SELECT "isActive" FROM "Floor" WHERE "name" = ${section} FOR SHARE
  `;
  if (!floors.length || (!floors[0]!.isActive && !allowInactive)) {
    throw ApiError.unprocessable("Validation failed", [
      { field: fieldName, message: "Floor not found or inactive" },
    ]);
  }
}
