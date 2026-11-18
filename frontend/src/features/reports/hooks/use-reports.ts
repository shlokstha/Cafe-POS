import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { reportApi, reportKeys } from "../api/report-api";
import type { ReportRange, SalesGroupBy } from "../types/report.types";

export function useProfitLossReport(params: Omit<ReportRange, "orderType">) {
  return useQuery({
    queryKey: reportKeys.profitLoss(params),
    queryFn: ({ signal }) => reportApi.profitLoss(params, signal),
  });
}

export function useSalesReport(params: ReportRange & { groupBy: SalesGroupBy }) {
  return useQuery({
    queryKey: reportKeys.sales(params),
    queryFn: ({ signal }) => reportApi.sales(params, signal),
    placeholderData: keepPreviousData,
  });
}

export function useProductReport(params: ReportRange & { categoryId?: string; limit: number }) {
  return useQuery({
    queryKey: reportKeys.products(params),
    queryFn: ({ signal }) => reportApi.products(params, signal),
    placeholderData: keepPreviousData,
  });
}

export function usePaymentReport(params: ReportRange) {
  return useQuery({
    queryKey: reportKeys.payments(params),
    queryFn: ({ signal }) => reportApi.payments(params, signal),
    placeholderData: keepPreviousData,
  });
}

export function useCashierReport(params: ReportRange) {
  return useQuery({
    queryKey: reportKeys.cashiers(params),
    queryFn: ({ signal }) => reportApi.cashiers(params, signal),
    placeholderData: keepPreviousData,
  });
}
