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
  sales: (p: ReportRange & { groupBy: SalesGroupBy }) => [...reportKeys.all, "sales", p] as const,
  products: (p: ReportRange & { categoryId?: string; limit: number }) =>
    [...reportKeys.all, "products", p] as const,
  payments: (p: ReportRange) => [...reportKeys.all, "payments", p] as const,
  cashiers: (p: ReportRange) => [...reportKeys.all, "cashiers", p] as const,
  dashboard: (p: ReportRange) => [...reportKeys.all, "dashboard", p] as const,
  profitLoss: (p: Omit<ReportRange, "orderType">) => [...reportKeys.all, "profit-loss", p] as const,
};

export const reportApi = {
  profitLoss: (p: Omit<ReportRange, "orderType">, signal?: AbortSignal) =>
    getData<ProfitLossReport>("/reports/profit-loss", { params: cleanParams(p), signal }),
  sales: (p: ReportRange & { groupBy: SalesGroupBy }, signal?: AbortSignal) =>
    getData<SalesReport>("/reports/sales", { params: cleanParams(p), signal }),
  products: (p: ReportRange & { categoryId?: string; limit: number }, signal?: AbortSignal) =>
    getData<ProductReport>("/reports/products", { params: cleanParams(p), signal }),
  payments: (p: ReportRange, signal?: AbortSignal) =>
    getData<PaymentReport>("/reports/payments", { params: cleanParams(p), signal }),
  cashiers: (p: ReportRange, signal?: AbortSignal) =>
    getData<CashierRow[]>("/reports/cashiers", { params: cleanParams(p), signal }),
};
