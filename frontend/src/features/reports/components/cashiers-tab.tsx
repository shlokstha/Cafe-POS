import { ErrorState } from "@/components/feedback/states";
import { Card, CardBody, CardHeader, Skeleton } from "@/components/ui";
import { useCashierReport } from "../hooks/use-reports";
import type { ReportRange } from "../types/report.types";
import { CashierTable } from "./cashier-table";

export function CashiersTab({ range }: { range: ReportRange }) {
  const query = useCashierReport(range);
  if (query.error) return <ErrorState error={query.error} onRetry={() => void query.refetch()} />;
  const rows = query.data ?? [];
  return (
    <Card>
      <CardHeader
        title="Staff summary"
        description="Orders and net sales are credited to the staff member who created the order; collections to whoever took the payment."
      />
      {query.isLoading ? (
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
