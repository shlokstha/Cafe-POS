import { reportKeys, type ReportRange } from "@/features/reports";
import { cleanParams, getData } from "@/lib/http";
import type { Dashboard } from "../types/dashboard.types";

export const dashboardKeys = { detail: (reportParams: ReportRange) => reportKeys.dashboard(reportParams) };

export const dashboardApi = {
  get: (reportParams: ReportRange, signal?: AbortSignal) =>
    getData<Dashboard>("/reports/dashboard", { params: cleanParams(reportParams), signal }),
};
