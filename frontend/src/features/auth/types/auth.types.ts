import type { Role } from "@/types/api";

export type Permission =
  | "menu:read"
  | "menu:write"
  | "tables:read"
  | "tables:write"
  | "orders:read"
  | "orders:create"
  | "orders:cancel"
  | "orders:discount"
  | "payments:record"
  | "payments:refund"
  | "customers:read"
  | "customers:write"
  | "expenses:read"
  | "expenses:write"
  | "inventory:read"
  | "inventory:write"
  | "reports:read"
  | "shifts:read_all"
  | "staff:read"
  | "staff:manage"
  | "settings:write"
  | "audit:read";

/** The signed-in user. Permissions come from the server; the UI only uses them to hide controls. */
export interface SessionUser {
  id: string;
  name: string;
  email: string;
  role: Role;
  mustChangePassword: boolean;
  permissions: Permission[];
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface ChangePasswordRequest {
  currentPassword: string;
  newPassword: string;
}
