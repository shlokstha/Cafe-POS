import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { auditLogApi, auditLogKeys } from "../api/audit-log-api";
import type { AuditLogQueryParams } from "../types/audit-log.types";

export function useAuditLogs(params: AuditLogQueryParams) {
  return useQuery({
    queryKey: auditLogKeys.list(params),
    queryFn: ({ signal }) => auditLogApi.list(params, signal),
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
