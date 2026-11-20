import { useReportFilters } from "../hooks/use-report-filters";
import { ReportPageLayout } from "../components/report-page-layout";
import { ErrorState } from "@/components/feedback/states";
import { Card, CardBody, CardHeader, Skeleton } from "@/components/ui";
import { useCashierReport } from "../hooks/use-reports";
import type { ReportRange } from "../types/report.types";
import { CashierTable } from "../components/cashier-table";

function StaffReport({ range }: { range: ReportRange }) {
  const cashierReportQuery = useCashierReport(range);
  if (cashierReportQuery.error)
    return (
      <ErrorState
        error={cashierReportQuery.error}
        onRetry={() => void cashierReportQuery.refetch()}
      />
    );
  const rows = cashierReportQuery.data ?? [];
  return (
    <Card>
      <CardHeader
        title="Staff summary"
        description="Orders and net sales are credited to the staff member who created the order; collections to whoever took the payment."
      />
      {cashierReportQuery.isLoading ? (
        <CardBody>
          <Skeleton className="h-40 w-full" />
        </CardBody>
      ) : rows.length === 0 ? (
        <CardBody className="text-sm text-stone-500">No staff activity in this period.</CardBody>
      ) : (
        <CashierTable rows={rows} />
      )}
    </Card>
  );
}

export default function StaffReportPage() {
  const filters = useReportFilters();

  return (
    <ReportPageLayout
      title="Staff Report"
      description="Staff sales and cashier performance."
      filters={filters}
    >
      <StaffReport range={filters.queryParams} />
    </ReportPageLayout>
  );
}
