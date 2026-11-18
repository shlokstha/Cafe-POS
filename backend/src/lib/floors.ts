import type { Tx } from "../db.js";
import { ApiError } from "./http.js";

/** Hold the parent lock through the caller's write so deactivation cannot race it. */
export async function assertFloorAssignment(tx: Tx, section: string | null | undefined, allowInactive = false, field = "section") {
  if (!section) return;
  const floors = await tx.$queryRaw<{ isActive: boolean }[]>`
    SELECT "isActive" FROM "Floor" WHERE "name" = ${section} FOR SHARE
  `;
  if (!floors.length || (!floors[0]!.isActive && !allowInactive)) {
    throw ApiError.unprocessable("Validation failed", [
      { field, message: "Floor not found or inactive" },
    ]);
  }
}
