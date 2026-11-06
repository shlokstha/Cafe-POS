import { keepPreviousData, useQuery } from "@tanstack/react-query";
import type { ReportRange } from "@/features/reports";
import { dashboardApi, dashboardKeys } from "../api/dashboard-api";

export function useDashboard(params: ReportRange) {
  return useQuery({
    queryKey: dashboardKeys.detail(params),
    queryFn: ({ signal }) => dashboardApi.get(params, signal),
    placeholderData: keepPreviousData,
    refetchInterval: 60_000,
  });
}
