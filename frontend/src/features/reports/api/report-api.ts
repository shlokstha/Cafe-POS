import { cleanParams, getData } from "@/lib/http";
import type {
  CashierRow,
  PaymentReport,
  ProductReport,
  ProfitLossReport,
  ReportRange,
  SalesGroupBy,
  SalesReport,
} from "../types/report.types";

export const reportKeys = {
  all: ["reports"] as const,
  sales: (reportParams: ReportRange & { groupBy: SalesGroupBy }) => [...reportKeys.all, "sales", reportParams] as const,
  products: (reportParams: ReportRange & { categoryId?: string; limit: number }) =>
    [...reportKeys.all, "products", reportParams] as const,
  payments: (reportParams: ReportRange) => [...reportKeys.all, "payments", reportParams] as const,
  cashiers: (reportParams: ReportRange) => [...reportKeys.all, "cashiers", reportParams] as const,
  dashboard: (reportParams: ReportRange) => [...reportKeys.all, "dashboard", reportParams] as const,
  profitLoss: (reportParams: Omit<ReportRange, "orderType">) => [...reportKeys.all, "profit-loss", reportParams] as const,
};

export const reportApi = {
  profitLoss: (reportParams: Omit<ReportRange, "orderType">, signal?: AbortSignal) =>
    getData<ProfitLossReport>("/reports/profit-loss", { params: cleanParams(reportParams), signal }),
  sales: (reportParams: ReportRange & { groupBy: SalesGroupBy }, signal?: AbortSignal) =>
    getData<SalesReport>("/reports/sales", { params: cleanParams(reportParams), signal }),
  products: (reportParams: ReportRange & { categoryId?: string; limit: number }, signal?: AbortSignal) =>
    getData<ProductReport>("/reports/products", { params: cleanParams(reportParams), signal }),
  payments: (reportParams: ReportRange, signal?: AbortSignal) =>
    getData<PaymentReport>("/reports/payments", { params: cleanParams(reportParams), signal }),
  cashiers: (reportParams: ReportRange, signal?: AbortSignal) =>
    getData<CashierRow[]>("/reports/cashiers", { params: cleanParams(reportParams), signal }),
};
