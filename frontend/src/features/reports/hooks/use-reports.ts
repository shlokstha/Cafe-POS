import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { reportApi, reportKeys } from "../api/report-api";
import type { ReportRange, SalesGroupBy } from "../types/report.types";

export function useProfitLossReport(reportQueryParams: Omit<ReportRange, "orderType">) {
  return useQuery({
    queryKey: reportKeys.profitLoss(reportQueryParams),
    queryFn: ({ signal }) => reportApi.profitLoss(reportQueryParams, signal),
  });
}

export function useSalesReport(reportQueryParams: ReportRange & { groupBy: SalesGroupBy }) {
  return useQuery({
    queryKey: reportKeys.sales(reportQueryParams),
    queryFn: ({ signal }) => reportApi.sales(reportQueryParams, signal),
    placeholderData: keepPreviousData,
  });
}

export function useProductReport(reportQueryParams: ReportRange & { categoryId?: string; limit: number }) {
  return useQuery({
    queryKey: reportKeys.products(reportQueryParams),
    queryFn: ({ signal }) => reportApi.products(reportQueryParams, signal),
    placeholderData: keepPreviousData,
  });
}

export function usePaymentReport(reportQueryParams: ReportRange) {
  return useQuery({
    queryKey: reportKeys.payments(reportQueryParams),
    queryFn: ({ signal }) => reportApi.payments(reportQueryParams, signal),
    placeholderData: keepPreviousData,
  });
}

export function useCashierReport(reportQueryParams: ReportRange) {
  return useQuery({
    queryKey: reportKeys.cashiers(reportQueryParams),
    queryFn: ({ signal }) => reportApi.cashiers(reportQueryParams, signal),
    placeholderData: keepPreviousData,
  });
}
