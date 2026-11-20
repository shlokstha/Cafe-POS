import type { ReactNode } from "react";
import { PageHeader } from "@/components/common/page-header";
import type { useReportFilters } from "../hooks/use-report-filters";
import { MetricDefinitionsPanel } from "./metric-definitions-panel";
import { ReportFilters } from "./report-filters";

interface ReportPageLayoutProps {
  title: string;
  description: string;
  filters: ReturnType<typeof useReportFilters>;
  orderTypeDisabled?: boolean;
  children: ReactNode;
}

export function ReportPageLayout({
  title,
  description,
  filters,
  orderTypeDisabled = false,
  children,
}: ReportPageLayoutProps) {
  return (
    <>
      <PageHeader title={title} description={description} />
      <div className="mb-6">
        <ReportFilters
          range={filters.range}
          onRangeChange={filters.onRangeChange}
          today={filters.today}
          orderType={orderTypeDisabled ? "" : filters.orderType}
          onOrderTypeChange={filters.onOrderTypeChange}
          orderTypeDisabled={orderTypeDisabled}
        />
      </div>
      <section aria-live="polite">{children}</section>
      <div className="mt-6">
        <MetricDefinitionsPanel />
      </div>
    </>
  );
}
