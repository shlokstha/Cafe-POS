import { useState } from "react";
import { Link } from "react-router";
import {
  ArrowUpRight,
  Banknote,
  Package,
  Receipt,
  RotateCcw,
  ShoppingBag,
  TrendingUp,
  Wallet,
} from "lucide-react";
import { PageHeader } from "@/components/common/page-header";
import type { DateRange } from "@/components/common/date-range-filter";
import { ErrorState } from "@/components/feedback/states";
import { Button, Card, CardBody, CardHeader, SegmentedControl, Skeleton } from "@/components/ui";
import {
  CashierTable,
  BreakdownChart,
  HorizontalBarChart,
  METRIC_DEFINITIONS,
  ReportFilters,
  TrendChart,
} from "@/features/reports";
import { useFormatters } from "@/features/settings";
import { ORDER_TYPE_LABEL, PAYMENT_METHOD_LABEL } from "@/lib/format";
import type { OrderType } from "@/types/api";
import { DashboardMetricCard } from "../components/dashboard-metric-card";
import { useDashboard } from "../hooks/use-dashboard";

const formatDashboardDayLabel = (period: string) =>
  new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "UTC" }).format(
    new Date(`${period}T00:00:00Z`),
  );

export default function DashboardPage() {
  const { money, today } = useFormatters();
  const todayDate = today();
  const [range, setRange] = useState<DateRange>({ from: todayDate, to: todayDate });
  const [orderType, setOrderType] = useState<OrderType | "">("");
  const [salesChartView, setSalesChartView] = useState<"area" | "bar">("area");
  const dashboardQuery = useDashboard({
    from: range.from,
    to: range.to,
    orderType: orderType || undefined,
  });
  const dashboardData = dashboardQuery.data;
  const dashboardSummary = dashboardData?.summary;
  const isDashboardLoading = dashboardQuery.isLoading;

  if (dashboardQuery.error && !dashboardData) {
    return (
      <>
        <PageHeader title="Dashboard" />
        <ErrorState error={dashboardQuery.error} onRetry={() => void dashboardQuery.refetch()} />
      </>
    );
  }

  return (
    <>
      <p className="text-brand-700 mb-2 text-[10px] font-semibold tracking-[0.18em] uppercase">
        Daily overview
      </p>
      <PageHeader
        title="Dashboard"
        description={
          range.from === range.to ? `Business day ${range.from}` : `${range.from} to ${range.to}`
        }
        actions={
          <Link to="/reports">
            <Button variant="outline">
              Explore reports <ArrowUpRight className="size-4" />
            </Button>
          </Link>
        }
      />
      <div className="mb-6 rounded-2xl border border-stone-200 bg-white p-3">
        <ReportFilters
          range={range}
          onRangeChange={setRange}
          today={todayDate}
          orderType={orderType}
          onOrderTypeChange={setOrderType}
        />
      </div>

      <section aria-label="Key figures" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <DashboardMetricCard
          label="Net sales"
          featured
          icon={<TrendingUp className="size-4" />}
          isLoading={isDashboardLoading}
          value={money(dashboardSummary?.netSales)}
          definition={METRIC_DEFINITIONS.netSales}
          sub={
            dashboardSummary &&
            `Gross ${money(dashboardSummary.grossSales)} − discounts ${money(dashboardSummary.discounts)}`
          }
        />
        <DashboardMetricCard
          label="Orders"
          icon={<ShoppingBag className="size-4" />}
          isLoading={isDashboardLoading}
          value={dashboardSummary?.orders ?? 0}
          definition={METRIC_DEFINITIONS.orders}
          sub={dashboardSummary && `${dashboardSummary.openOrders} open or held right now`}
        />
        <DashboardMetricCard
          label="Avg order value"
          icon={<Receipt className="size-4" />}
          isLoading={isDashboardLoading}
          value={money(dashboardSummary?.averageOrderValue)}
          definition={METRIC_DEFINITIONS.averageOrderValue}
        />
        <DashboardMetricCard
          label="Net collections"
          icon={<Banknote className="size-4" />}
          isLoading={isDashboardLoading}
          value={money(dashboardSummary?.netCollections)}
          definition={METRIC_DEFINITIONS.netCollections}
          sub={dashboardSummary && `Collected ${money(dashboardSummary.collections)}`}
        />
      </section>

      <details className="mt-4 rounded-2xl border border-stone-200 bg-white p-4">
        <summary className="cursor-pointer text-sm font-semibold text-stone-700">
          Sales & costs breakdown{" "}
          <span className="ml-2 text-xs font-normal text-stone-500">
            Refunds, expenses, tax and more
          </span>
        </summary>
        <section aria-label="Costs and refunds" className="mt-4 grid gap-4 sm:grid-cols-3">
          <DashboardMetricCard
            label="Refunds"
            icon={<RotateCcw className="size-4" />}
            isLoading={isDashboardLoading}
            value={money(dashboardSummary?.refunds)}
            definition={METRIC_DEFINITIONS.refunds}
            sub={dashboardSummary && `${dashboardSummary.refundCount} refund(s)`}
          />
          <DashboardMetricCard
            label="Expenses"
            icon={<Wallet className="size-4" />}
            isLoading={isDashboardLoading}
            value={money(dashboardSummary?.expenses)}
            definition={METRIC_DEFINITIONS.expenses}
            sub={dashboardSummary && `${dashboardSummary.expenseCount} expense(s)`}
          />
          <DashboardMetricCard
            label="Inventory cost"
            icon={<Package className="size-4" />}
            isLoading={isDashboardLoading}
            value={money(dashboardSummary?.inventoryPurchases)}
            definition={METRIC_DEFINITIONS.inventoryPurchases}
            sub={dashboardSummary && `${dashboardSummary.inventoryPurchaseCount} purchase(s)`}
          />
        </section>

        <section
          aria-label="Sales components"
          className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-4 xl:grid-cols-8"
        >
          <DashboardMetricCard
            size="sm"
            label="Gross sales"
            isLoading={isDashboardLoading}
            value={money(dashboardSummary?.grossSales)}
            definition={METRIC_DEFINITIONS.grossSales}
          />
          <DashboardMetricCard
            size="sm"
            label="Discounts"
            isLoading={isDashboardLoading}
            value={money(dashboardSummary?.discounts)}
            definition={METRIC_DEFINITIONS.discounts}
          />
          <DashboardMetricCard
            size="sm"
            label="Service charges"
            isLoading={isDashboardLoading}
            value={money(dashboardSummary?.serviceCharges)}
            definition={METRIC_DEFINITIONS.serviceCharges}
          />
          <DashboardMetricCard
            size="sm"
            label="Tax"
            isLoading={isDashboardLoading}
            value={money(dashboardSummary?.tax)}
            definition={METRIC_DEFINITIONS.tax}
          />
          <DashboardMetricCard
            size="sm"
            label="Delivery fees"
            isLoading={isDashboardLoading}
            value={money(dashboardSummary?.deliveryFees)}
            definition={METRIC_DEFINITIONS.deliveryFees}
          />
          <DashboardMetricCard
            size="sm"
            label="Total billed"
            isLoading={isDashboardLoading}
            value={money(dashboardSummary?.totalBilled)}
            definition={METRIC_DEFINITIONS.totalBilled}
          />
          <DashboardMetricCard
            size="sm"
            label="Cancelled"
            isLoading={isDashboardLoading}
            value={dashboardSummary?.cancelledOrders ?? 0}
            definition={METRIC_DEFINITIONS.cancelledOrders}
          />
          <DashboardMetricCard
            size="sm"
            label="Open orders"
            isLoading={isDashboardLoading}
            value={dashboardSummary?.openOrders ?? 0}
            definition={METRIC_DEFINITIONS.openOrders}
          />
        </section>
      </details>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-3">
          <CardHeader
            title="Net sales by day"
            description="Completed orders, by completion date."
            action={
              <SegmentedControl<"area" | "bar">
                ariaLabel="Sales chart view"
                value={salesChartView}
                onChange={setSalesChartView}
                options={[
                  { value: "area", label: "Trend" },
                  { value: "bar", label: "Bars" },
                ]}
              />
            }
          />
          <CardBody>
            <TrendChart
              view={salesChartView}
              isLoading={isDashboardLoading}
              data={(dashboardData?.salesTrend ?? []).map((salesPoint) => ({
                label: formatDashboardDayLabel(salesPoint.period),
                value: Number(salesPoint.netSales),
              }))}
              ariaLabel="Net sales per day for the selected range"
              valueLabel="Net sales"
              format={money}
              emptyText="No completed sales in this period"
            />
          </CardBody>
        </Card>

        <Card>
          <CardHeader title="Net sales by order type" />
          <CardBody>
            <HorizontalBarChart
              isLoading={isDashboardLoading}
              data={(dashboardData?.byOrderType ?? []).map((orderTypeSummary) => ({
                label: ORDER_TYPE_LABEL[orderTypeSummary.type],
                value: Number(orderTypeSummary.netSales),
              }))}
              ariaLabel="Net sales by order type"
              valueLabel="Net sales"
              format={money}
            />
            {dashboardData && dashboardData.byOrderType.length > 0 && (
              <ul className="mt-3 space-y-1 text-sm">
                {dashboardData.byOrderType.map((orderTypeSummary) => (
                  <li key={orderTypeSummary.type} className="flex justify-between text-stone-600">
                    <span>
                      {ORDER_TYPE_LABEL[orderTypeSummary.type]} · {orderTypeSummary.orders} orders
                    </span>
                    <span className="font-medium text-stone-900 tabular-nums">
                      {money(orderTypeSummary.netSales)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </CardBody>
        </Card>

        <Card>
          <CardHeader
            title="Collections by method"
            description="Payments recorded in the period."
          />
          <CardBody>
            <BreakdownChart
              isLoading={isDashboardLoading}
              data={(dashboardData?.byPaymentMethod ?? []).map((paymentMethodSummary) => ({
                label: `${PAYMENT_METHOD_LABEL[paymentMethodSummary.method]} · ${paymentMethodSummary.count}`,
                value: Number(paymentMethodSummary.amount),
              }))}
              ariaLabel="Payments collected by method"
              valueLabel="Collected"
              format={money}
            />
          </CardBody>
        </Card>

        <Card>
          <CardHeader
            title="Top products"
            action={
              <Link to="/reports" className="text-brand-700 text-sm font-medium hover:underline">
                All reports
              </Link>
            }
          />
          <CardBody className="pt-2">
            {isDashboardLoading ? (
              <Skeleton className="h-40 w-full" />
            ) : !dashboardData?.topProducts.length ? (
              <p className="py-6 text-center text-sm text-stone-500">No products sold yet.</p>
            ) : (
              <ol className="divide-y divide-stone-100">
                {dashboardData.topProducts.map((productRow, itemIndex) => (
                  <li key={productRow.productId} className="flex items-center gap-3 py-2.5 text-sm">
                    <span className="w-5 text-stone-400 tabular-nums">{itemIndex + 1}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium text-stone-900">
                        {productRow.name}
                      </span>
                      <span className="text-xs text-stone-500">
                        {productRow.category} · {productRow.quantity} sold
                      </span>
                    </span>
                    <span className="font-medium tabular-nums">{money(productRow.sales)}</span>
                  </li>
                ))}
              </ol>
            )}
          </CardBody>
        </Card>
      </div>

      <Card className="mt-6">
        <CardHeader
          title="Staff summary"
          description="Orders credited to their creator; collections to whoever took the payment."
        />
        {isDashboardLoading ? (
          <CardBody>
            <Skeleton className="h-32 w-full" />
          </CardBody>
        ) : !dashboardData?.cashiers.length ? (
          <CardBody className="text-sm text-stone-500">No staff activity in this period.</CardBody>
        ) : (
          <CashierTable rows={dashboardData.cashiers} />
        )}
      </Card>
    </>
  );
}
