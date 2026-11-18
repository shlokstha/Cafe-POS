import { getData, getPage } from "@/lib/http";
import type { AuditLog, AuditLogQueryParams } from "../types/audit-log.types";

export const auditLogKeys = {
  all: ["audit-logs"] as const,
  lists: () => [...auditLogKeys.all, "list"] as const,
  list: (auditLogQueryParams: AuditLogQueryParams) => [...auditLogKeys.lists(), auditLogQueryParams] as const,
  actions: () => [...auditLogKeys.all, "actions"] as const,
};

export const auditLogApi = {
  list: (auditLogQueryParams: AuditLogQueryParams, signal?: AbortSignal) =>
    getPage<AuditLog>("/audit-logs", auditLogQueryParams, { signal }),
  actions: () => getData<string[]>("/audit-logs/actions"),
};
