import type { Role } from "@/types/api";

/**
 * Mirrors the server's privilege rules so the UI only offers allowed actions.
 * The API enforces these independently.
 */
export const MANAGEABLE_ROLES: Record<Role, readonly Role[]> = {
  OWNER: ["OWNER", "MANAGER", "CASHIER"],
  MANAGER: ["CASHIER"],
  CASHIER: [],
};

export function canManage(actorRole: Role | undefined, targetRole: Role) {
  return Boolean(actorRole && MANAGEABLE_ROLES[actorRole].includes(targetRole));
}
