import { keepPreviousData, useQuery } from "@tanstack/react-query";
import type { ReportRange } from "@/features/reports";
import { dashboardApi, dashboardKeys } from "../api/dashboard-api";

export function useDashboard(dashboardQueryParams: ReportRange) {
  return useQuery({
    queryKey: dashboardKeys.detail(dashboardQueryParams),
    queryFn: ({ signal }) => dashboardApi.get(dashboardQueryParams, signal),
    placeholderData: keepPreviousData,
    refetchInterval: 60_000,
  });
}
