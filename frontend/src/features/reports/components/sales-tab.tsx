import { useState } from "react";
import { ErrorState } from "@/components/feedback/states";
import { Card, CardBody, CardHeader, SegmentedControl, Skeleton } from "@/components/ui";
import { useFormatters } from "@/features/settings";
import { useSalesReport } from "../hooks/use-reports";
import type { ReportRange, SalesGroupBy, SalesPoint } from "../types/report.types";
import { TrendChart } from "./report-charts";
import { ReportTable, type ReportTableColumn } from "./report-table";

const sumSalesMetric = (rows: SalesPoint[], metricName: keyof SalesPoint) => rows.reduce((metricTotal, salesPoint) => metricTotal + Number(salesPoint[metricName]), 0);

function formatSalesPeriodLabel(period: string, groupBy: SalesGroupBy) {
  const periodDate = new Date(`${period}T00:00:00Z`);
  if (groupBy === "month")
    return new Intl.DateTimeFormat("en-GB", {
      month: "short",
      year: "numeric",
      timeZone: "UTC",
    }).format(periodDate);
  const label = new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  }).format(periodDate);
  return groupBy === "week" ? `Week of ${label}` : label;
}

export function SalesTab({ range }: { range: ReportRange }) {
  const { money } = useFormatters();
  const [groupBy, setGroupBy] = useState<SalesGroupBy>("day");
  const salesReportQuery = useSalesReport({ ...range, groupBy });
  const rows = salesReportQuery.data?.series ?? [];

  const columns: ReportTableColumn<SalesPoint>[] = [
    { header: "Period", cell: (salesPoint) => formatSalesPeriodLabel(salesPoint.period, groupBy), footer: "Total" },
    { header: "Orders", align: "right", cell: (salesPoint) => salesPoint.orders, footer: sumSalesMetric(rows, "orders") },
    {
      header: "Gross sales",
      align: "right",
      cell: (salesPoint) => money(salesPoint.grossSales),
      footer: money(sumSalesMetric(rows, "grossSales")),
    },
    {
      header: "Discounts",
      align: "right",
      cell: (salesPoint) => money(salesPoint.discounts),
      footer: money(sumSalesMetric(rows, "discounts")),
    },
    {
      header: "Net sales",
      align: "right",
      cell: (salesPoint) => money(salesPoint.netSales),
      footer: money(sumSalesMetric(rows, "netSales")),
    },
    { header: "Tax", align: "right", cell: (salesPoint) => money(salesPoint.tax), footer: money(sumSalesMetric(rows, "tax")) },
    {
      header: "Total billed",
      align: "right",
      cell: (salesPoint) => money(salesPoint.totalBilled),
      footer: money(sumSalesMetric(rows, "totalBilled")),
    },
  ];

  if (salesReportQuery.error) return <ErrorState error={salesReportQuery.error} onRetry={() => void salesReportQuery.refetch()} />;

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
            isLoading={salesReportQuery.isLoading}
            data={rows.map((salesPoint) => ({
              label: formatSalesPeriodLabel(salesPoint.period, groupBy),
              value: Number(salesPoint.netSales),
            }))}
            ariaLabel={`Net sales by ${groupBy}; values listed in the table below`}
            valueLabel="Net sales"
            format={money}
          />
        </CardBody>
      </Card>
      <Card>
        <CardHeader title="Sales breakdown" />
        {salesReportQuery.isLoading ? (
          <CardBody>
            <Skeleton className="h-40 w-full" />
          </CardBody>
        ) : rows.length === 0 ? (
          <CardBody className="text-sm text-stone-500">
            No completed orders in this period.
          </CardBody>
        ) : (
          <ReportTable
            caption="Sales by period"
            columns={columns}
            rows={rows}
            rowKey={(salesPoint) => salesPoint.period}
            showFooter
          />
        )}
      </Card>
    </div>
  );
}
