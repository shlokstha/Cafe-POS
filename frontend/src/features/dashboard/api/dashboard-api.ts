import { reportKeys, type ReportRange } from "@/features/reports";
import { cleanParams, getData } from "@/lib/http";
import type { Dashboard } from "../types/dashboard.types";

export const dashboardKeys = { detail: (p: ReportRange) => reportKeys.dashboard(p) };

export const dashboardApi = {
  get: (p: ReportRange, signal?: AbortSignal) =>
    getData<Dashboard>("/reports/dashboard", { params: cleanParams(p), signal }),
};
