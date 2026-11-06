import type { ListParams, Role } from "@/types/api";

export interface AuditLog {
  id: string;
  action: string;
  entityType: string;
  entityId: string | null;
  metadata: unknown;
  ipAddress: string | null;
  createdAt: string;
  actor: { id: string; name: string; role: Role } | null;
}

export interface AuditLogQueryParams extends ListParams {
  action?: string;
  entityType?: string;
  actorId?: string;
  /** ISO datetimes */
  from?: string;
  to?: string;
}

export const AUDIT_ENTITY_TYPES = [
  "User",
  "Category",
  "Product",
  "ProductVariant",
  "Addon",
  "AddonGroup",
  "RestaurantTable",
  "Order",
  "Payment",
  "Refund",
  "Shift",
  "Expense",
  "BusinessSetting",
] as const;
