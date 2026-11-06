import { getData, getPage } from "@/lib/http";
import type { AuditLog, AuditLogQueryParams } from "../types/audit-log.types";

export const auditLogKeys = {
  all: ["audit-logs"] as const,
  lists: () => [...auditLogKeys.all, "list"] as const,
  list: (params: AuditLogQueryParams) => [...auditLogKeys.lists(), params] as const,
  actions: () => [...auditLogKeys.all, "actions"] as const,
};

export const auditLogApi = {
  list: (params: AuditLogQueryParams, signal?: AbortSignal) =>
    getPage<AuditLog>("/audit-logs", params, { signal }),
  actions: () => getData<string[]>("/audit-logs/actions"),
};
