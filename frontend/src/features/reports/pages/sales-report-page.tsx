import { useReportFilters } from "../hooks/use-report-filters";
import { ReportPageLayout } from "../components/report-page-layout";
import { useState } from "react";
import { Percent, Receipt, ShoppingBag, TrendingUp } from "lucide-react";
import { ErrorState } from "@/components/feedback/states";
import { Card, CardBody, CardHeader, SegmentedControl, Skeleton } from "@/components/ui";
import { DashboardMetricCard } from "@/features/dashboard/components/dashboard-metric-card";
import { useFormatters } from "@/features/settings";
import { useProductReport, useSalesReport } from "../hooks/use-reports";
import type { ReportRange, SalesGroupBy, SalesPoint } from "../types/report.types";
import { BreakdownChart, HorizontalBarChart, TrendChart } from "../components/report-charts";
import { METRIC_DEFINITIONS } from "../components/metric-definitions";
import { ReportTable, type ReportTableColumn } from "../components/report-table";

const sumSalesMetric = (rows: SalesPoint[], metricName: keyof SalesPoint) =>
  rows.reduce((metricTotal, salesPoint) => metricTotal + Number(salesPoint[metricName]), 0);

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

function SalesReport({ range }: { range: ReportRange }) {
  const { money } = useFormatters();
  const [groupBy, setGroupBy] = useState<SalesGroupBy>("day");
  const salesReportQuery = useSalesReport({ ...range, groupBy });
  const isLoading = salesReportQuery.isLoading || salesReportQuery.isPlaceholderData;
  const rows = salesReportQuery.isPlaceholderData ? [] : (salesReportQuery.data?.series ?? []);
  const orders = sumSalesMetric(rows, "orders");
  const grossSales = sumSalesMetric(rows, "grossSales");
  const netSales = sumSalesMetric(rows, "netSales");
  const discounts = sumSalesMetric(rows, "discounts");
  const averageOrderValue = orders > 0 ? netSales / orders : 0;
  const periodData = rows.map((point) => ({
    label: formatSalesPeriodLabel(point.period, groupBy),
    point,
  }));

  const columns: ReportTableColumn<SalesPoint>[] = [
    {
      header: "Period",
      cell: (salesPoint) => formatSalesPeriodLabel(salesPoint.period, groupBy),
      footer: "Total",
    },
    {
      header: "Orders",
      align: "right",
      cell: (salesPoint) => salesPoint.orders,
      footer: sumSalesMetric(rows, "orders"),
    },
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
    {
      header: "Avg order value",
      align: "right",
      cell: (salesPoint) =>
        money(salesPoint.orders > 0 ? Number(salesPoint.netSales) / salesPoint.orders : 0),
      footer: money(averageOrderValue),
    },
    {
      header: "Tax",
      align: "right",
      cell: (salesPoint) => money(salesPoint.tax),
      footer: money(sumSalesMetric(rows, "tax")),
    },
    {
      header: "Total billed",
      align: "right",
      cell: (salesPoint) => money(salesPoint.totalBilled),
      footer: money(sumSalesMetric(rows, "totalBilled")),
    },
  ];

  if (salesReportQuery.error)
    return (
      <ErrorState error={salesReportQuery.error} onRetry={() => void salesReportQuery.refetch()} />
    );

  return (
    <div className="space-y-6">
      <section aria-label="Sales key figures" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <DashboardMetricCard
          label="Net sales"
          featured
          icon={<TrendingUp className="size-4" />}
          value={money(netSales)}
          definition={METRIC_DEFINITIONS.netSales}
          isLoading={isLoading}
          sub={`Gross sales ${money(grossSales)}`}
        />
        <DashboardMetricCard
          label="Completed orders"
          icon={<ShoppingBag className="size-4" />}
          value={orders.toLocaleString()}
          definition={METRIC_DEFINITIONS.orders}
          isLoading={isLoading}
          sub="Completed in the selected period"
        />
        <DashboardMetricCard
          label="Avg order value"
          icon={<Receipt className="size-4" />}
          value={money(averageOrderValue)}
          definition={METRIC_DEFINITIONS.averageOrderValue}
          isLoading={isLoading}
          sub="Net sales per completed order"
        />
        <DashboardMetricCard
          label="Discounts"
          icon={<Percent className="size-4" />}
          value={money(discounts)}
          definition={METRIC_DEFINITIONS.discounts}
          isLoading={isLoading}
          sub={
            grossSales > 0
              ? `${((discounts / grossSales) * 100).toFixed(1)}% of gross sales`
              : "No gross sales in this period"
          }
        />
      </section>
      <div className="grid gap-6 xl:grid-cols-3">
        <Card className="min-w-0 xl:col-span-2">
          <CardHeader
            title="Net sales over time"
            description="Revenue after discounts, before tax and fees."
            className="flex-col sm:flex-row"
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
              isLoading={isLoading}
              data={periodData.map(({ label, point }) => ({
                label,
                value: Number(point.netSales),
              }))}
              ariaLabel={`Net sales by ${groupBy}; values listed in the table below`}
              valueLabel="Net sales"
              format={money}
            />
          </CardBody>
        </Card>
        <Card className="min-w-0">
          <CardHeader title="Order volume" description={`Completed orders by ${groupBy}.`} />
          <CardBody>
            <TrendChart
              view="bar"
              isLoading={isLoading}
              data={periodData.map(({ label, point }) => ({ label, value: point.orders }))}
              ariaLabel={`Completed orders by ${groupBy}; values in the sales breakdown table`}
              valueLabel="Completed orders"
              allowDecimals={false}
              format={(value) => value.toLocaleString()}
            />
          </CardBody>
        </Card>
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="min-w-0">
          <CardHeader
            title="Average order value"
            description="See whether customers are spending more per order."
          />
          <CardBody>
            <TrendChart
              isLoading={isLoading}
              data={periodData.map(({ label, point }) => ({
                label,
                value: point.orders > 0 ? Number(point.netSales) / point.orders : 0,
              }))}
              ariaLabel={`Average order value by ${groupBy}; values in the sales breakdown table`}
              valueLabel="Avg order value"
              format={money}
            />
          </CardBody>
        </Card>
        <Card className="min-w-0">
          <CardHeader
            title="Discounts over time"
            description="Track how much sales value is given away in discounts."
          />
          <CardBody>
            <TrendChart
              view="bar"
              isLoading={isLoading}
              data={periodData.map(({ label, point }) => ({
                label,
                value: Number(point.discounts),
              }))}
              ariaLabel={`Discounts by ${groupBy}; values in the sales breakdown table`}
              emptyText="No discounts in this period"
              valueLabel="Discounts"
              format={money}
            />
          </CardBody>
        </Card>
      </div>
      <SalesProductCharts range={range} />
      <Card>
        <CardHeader
          title="Sales breakdown"
          description="Completed orders grouped by completion date. Only periods with completed orders are listed. Average order value uses net sales, not the billed total."
        />
        {isLoading ? (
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

function SalesProductCharts({ range }: { range: ReportRange }) {
  const { money } = useFormatters();
  const productsQuery = useProductReport({ ...range, limit: 5 });
  const isLoading = productsQuery.isLoading || productsQuery.isPlaceholderData;
  const products = productsQuery.isPlaceholderData ? [] : (productsQuery.data?.products ?? []);
  const categories = productsQuery.isPlaceholderData ? [] : (productsQuery.data?.categories ?? []);

  if (productsQuery.error)
    return (
      <Card>
        <CardHeader title="Product and category sales" />
        <ErrorState error={productsQuery.error} onRetry={() => void productsQuery.refetch()} />
      </Card>
    );

  return (
    <section aria-label="Sales mix" className="grid gap-6 lg:grid-cols-2">
      <Card className="min-w-0">
        <CardHeader
          title="Top-selling products"
          description="Top 5 by item sales, before order-level discounts."
        />
        <CardBody>
          <HorizontalBarChart
            isLoading={isLoading}
            data={products.map((product) => ({
              label: product.name,
              value: Number(product.sales),
            }))}
            ariaLabel="Top-selling products by item sales; exact values listed below"
            valueLabel="Item sales"
            format={money}
          />
          {!isLoading && products.length > 0 && (
            <dl className="mt-4 divide-y divide-stone-100">
              {products.map((product) => (
                <div
                  key={product.productId}
                  className="flex items-start justify-between gap-4 py-2 text-sm"
                >
                  <dt className="min-w-0 break-words text-stone-600">
                    {product.name}
                    <span className="block text-xs text-stone-400">
                      {product.quantity.toLocaleString()} sold
                    </span>
                  </dt>
                  <dd className="shrink-0 font-medium tabular-nums">{money(product.sales)}</dd>
                </div>
              ))}
            </dl>
          )}
        </CardBody>
      </Card>
      <Card className="min-w-0">
        <CardHeader
          title="Sales by category"
          description="Share of item sales, before order-level discounts."
        />
        <CardBody>
          <BreakdownChart
            isLoading={isLoading}
            data={categories.map((category) => ({
              label: category.name,
              value: Number(category.sales),
            }))}
            ariaLabel="Sales by category"
            valueLabel="Item sales"
            format={money}
          />
        </CardBody>
      </Card>
    </section>
  );
}

export default function SalesReportPage() {
  const filters = useReportFilters();

  return (
    <ReportPageLayout
      title="Sales Report"
      description="Track revenue, order volume, customer spending and your best-selling menu items. All figures cover completed orders in the selected period."
      filters={filters}
    >
      <SalesReport range={filters.queryParams} />
    </ReportPageLayout>
  );
}
