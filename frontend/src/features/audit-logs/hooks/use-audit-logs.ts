import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { auditLogApi, auditLogKeys } from "../api/audit-log-api";
import type { AuditLogQueryParams } from "../types/audit-log.types";

export function useAuditLogs(auditLogQueryParams: AuditLogQueryParams) {
  return useQuery({
    queryKey: auditLogKeys.list(auditLogQueryParams),
    queryFn: ({ signal }) => auditLogApi.list(auditLogQueryParams, signal),
    placeholderData: keepPreviousData,
  });
}

export function useAuditActions() {
  return useQuery({
    queryKey: auditLogKeys.actions(),
    queryFn: auditLogApi.actions,
    staleTime: 5 * 60_000,
  });
}
