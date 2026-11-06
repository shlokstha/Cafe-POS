import { useAuth } from "@/features/auth";
import type { Permission } from "@/features/auth";

export function usePermission(permission: Permission) {
  const { can } = useAuth();
  return can(permission);
}
