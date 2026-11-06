import { useState } from "react";
import { ErrorState } from "@/components/feedback/states";
import { Card, CardBody, CardHeader, SegmentedControl, Skeleton } from "@/components/ui";
import { useFormatters } from "@/features/settings";
import { useSalesReport } from "../hooks/use-reports";
import type { ReportRange, SalesGroupBy, SalesPoint } from "../types/report.types";
import { TrendChart } from "./charts";
import { SimpleTable, type SimpleColumn } from "./simple-table";

const sum = (rows: SalesPoint[], k: keyof SalesPoint) => rows.reduce((s, r) => s + Number(r[k]), 0);

function periodLabel(period: string, groupBy: SalesGroupBy) {
  const d = new Date(`${period}T00:00:00Z`);
  if (groupBy === "month")
    return new Intl.DateTimeFormat("en-GB", {
      month: "short",
      year: "numeric",
      timeZone: "UTC",
    }).format(d);
  const label = new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  }).format(d);
  return groupBy === "week" ? `Week of ${label}` : label;
}

export function SalesTab({ range }: { range: ReportRange }) {
  const { money } = useFormatters();
  const [groupBy, setGroupBy] = useState<SalesGroupBy>("day");
  const query = useSalesReport({ ...range, groupBy });
  const rows = query.data?.series ?? [];

  const columns: SimpleColumn<SalesPoint>[] = [
    { header: "Period", cell: (r) => periodLabel(r.period, groupBy), footer: "Total" },
    { header: "Orders", align: "right", cell: (r) => r.orders, footer: sum(rows, "orders") },
    {
      header: "Gross sales",
      align: "right",
      cell: (r) => money(r.grossSales),
      footer: money(sum(rows, "grossSales")),
    },
    {
      header: "Discounts",
      align: "right",
      cell: (r) => money(r.discounts),
      footer: money(sum(rows, "discounts")),
    },
    {
      header: "Net sales",
      align: "right",
      cell: (r) => money(r.netSales),
      footer: money(sum(rows, "netSales")),
    },
    { header: "Tax", align: "right", cell: (r) => money(r.tax), footer: money(sum(rows, "tax")) },
    {
      header: "Total billed",
      align: "right",
      cell: (r) => money(r.totalBilled),
      footer: money(sum(rows, "totalBilled")),
    },
  ];

  if (query.error) return <ErrorState error={query.error} onRetry={() => void query.refetch()} />;

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader
          title="Net sales over time"
          description="Completed orders, grouped by completion date."
          action={
            <SegmentedControl<SalesGroupBy>
              ariaLabel="Group by"
              value={groupBy}
              onChange={setGroupBy}
              options={[
                { value: "day", label: "Daily" },
                { value: "week", label: "Weekly" },
                { value: "month", label: "Monthly" },
              ]}
            />
          }
        />
        <CardBody>
          <TrendChart
            isLoading={query.isLoading}
            data={rows.map((r) => ({
              label: periodLabel(r.period, groupBy),
              value: Number(r.netSales),
            }))}
            ariaLabel={`Net sales by ${groupBy}; values listed in the table below`}
            valueLabel="Net sales"
            format={money}
          />
        </CardBody>
      </Card>
      <Card>
        <CardHeader title="Sales breakdown" />
        {query.isLoading ? (
          <CardBody>
            <Skeleton className="h-40 w-full" />
          </CardBody>
        ) : rows.length === 0 ? (
          <CardBody className="text-sm text-stone-500">
            No completed orders in this period.
          </CardBody>
        ) : (
          <SimpleTable
            caption="Sales by period"
            columns={columns}
            rows={rows}
            rowKey={(r) => r.period}
            showFooter
          />
        )}
      </Card>
    </div>
  );
}
