import { useState } from "react";
import { Link } from "react-router";
import { Banknote, Package, Receipt, RotateCcw, ShoppingBag, TrendingUp, Wallet } from "lucide-react";
import { PageHeader } from "@/components/common/page-header";
import type { DateRange } from "@/components/common/date-range-filter";
import { ErrorState } from "@/components/feedback/states";
import { Card, CardBody, CardHeader, Skeleton } from "@/components/ui";
import {
  CashierTable,
  HBarChart,
  METRIC_DEFINITIONS,
  ReportFilters,
  TrendChart,
} from "@/features/reports";
import { useFormatters } from "@/features/settings";
import { ORDER_TYPE_LABEL, PAYMENT_METHOD_LABEL } from "@/lib/format";
import type { OrderType } from "@/types/api";
import { KpiCard } from "../components/kpi-card";
import { useDashboard } from "../hooks/use-dashboard";

const dayLabel = (period: string) =>
  new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "UTC" }).format(
    new Date(`${period}T00:00:00Z`),
  );

export default function DashboardPage() {
  const { money, today } = useFormatters();
  const t = today();
  const [range, setRange] = useState<DateRange>({ from: t, to: t });
  const [orderType, setOrderType] = useState<OrderType | "">("");
  const query = useDashboard({ from: range.from, to: range.to, orderType: orderType || undefined });
  const d = query.data;
  const s = d?.summary;
  const loading = query.isLoading;

  if (query.error && !d) {
    return (
      <>
        <PageHeader title="Dashboard" />
        <ErrorState error={query.error} onRetry={() => void query.refetch()} />
      </>
    );
  }

  return (
    <>
      <PageHeader
        title="Dashboard"
        description={
          range.from === range.to ? `Business day ${range.from}` : `${range.from} to ${range.to}`
        }
      />
      <div className="mb-6">
        <ReportFilters
          range={range}
          onRangeChange={setRange}
          today={t}
          orderType={orderType}
          onOrderTypeChange={setOrderType}
        />
      </div>

      <section aria-label="Key figures" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          label="Net sales"
          icon={<TrendingUp className="size-4" />}
          isLoading={loading}
          value={money(s?.netSales)}
          definition={METRIC_DEFINITIONS.netSales}
          sub={s && `Gross ${money(s.grossSales)} − discounts ${money(s.discounts)}`}
        />
        <KpiCard
          label="Orders"
          icon={<ShoppingBag className="size-4" />}
          isLoading={loading}
          value={s?.orders ?? 0}
          definition={METRIC_DEFINITIONS.orders}
          sub={s && `${s.openOrders} open or held right now`}
        />
        <KpiCard
          label="Avg order value"
          icon={<Receipt className="size-4" />}
          isLoading={loading}
          value={money(s?.averageOrderValue)}
          definition={METRIC_DEFINITIONS.averageOrderValue}
        />
        <KpiCard
          label="Net collections"
          icon={<Banknote className="size-4" />}
          isLoading={loading}
          value={money(s?.netCollections)}
          definition={METRIC_DEFINITIONS.netCollections}
          sub={s && `Collected ${money(s.collections)}`}
        />
        <KpiCard
          label="Refunds"
          icon={<RotateCcw className="size-4" />}
          isLoading={loading}
          value={money(s?.refunds)}
          definition={METRIC_DEFINITIONS.refunds}
          sub={s && `${s.refundCount} refund(s)`}
        />
        <KpiCard
          label="Expenses"
          icon={<Wallet className="size-4" />}
          isLoading={loading}
          value={money(s?.expenses)}
          definition={METRIC_DEFINITIONS.expenses}
          sub={s && `${s.expenseCount} expense(s)`}
        />
        <KpiCard
          label="Inventory cost"
          icon={<Package className="size-4" />}
          isLoading={loading}
          value={money(s?.inventoryPurchases)}
          definition={METRIC_DEFINITIONS.inventoryPurchases}
          sub={s && `${s.inventoryPurchaseCount} purchase(s)`}
        />
      </section>

      <section
        aria-label="Sales components"
        className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-4 xl:grid-cols-8"
      >
        <KpiCard
          size="sm"
          label="Gross sales"
          isLoading={loading}
          value={money(s?.grossSales)}
          definition={METRIC_DEFINITIONS.grossSales}
        />
        <KpiCard
          size="sm"
          label="Discounts"
          isLoading={loading}
          value={money(s?.discounts)}
          definition={METRIC_DEFINITIONS.discounts}
        />
        <KpiCard
          size="sm"
          label="Service charges"
          isLoading={loading}
          value={money(s?.serviceCharges)}
          definition={METRIC_DEFINITIONS.serviceCharges}
        />
        <KpiCard
          size="sm"
          label="Tax"
          isLoading={loading}
          value={money(s?.tax)}
          definition={METRIC_DEFINITIONS.tax}
        />
        <KpiCard
          size="sm"
          label="Delivery fees"
          isLoading={loading}
          value={money(s?.deliveryFees)}
          definition={METRIC_DEFINITIONS.deliveryFees}
        />
        <KpiCard
          size="sm"
          label="Total billed"
          isLoading={loading}
          value={money(s?.totalBilled)}
          definition={METRIC_DEFINITIONS.totalBilled}
        />
        <KpiCard
          size="sm"
          label="Cancelled"
          isLoading={loading}
          value={s?.cancelledOrders ?? 0}
          definition={METRIC_DEFINITIONS.cancelledOrders}
        />
        <KpiCard
          size="sm"
          label="Open orders"
          isLoading={loading}
          value={s?.openOrders ?? 0}
          definition={METRIC_DEFINITIONS.openOrders}
        />
      </section>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-3">
          <CardHeader
            title="Net sales by day"
            description="Completed orders, by completion date."
          />
          <CardBody>
            <TrendChart
              isLoading={loading}
              data={(d?.salesTrend ?? []).map((p) => ({
                label: dayLabel(p.period),
                value: Number(p.netSales),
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
            <HBarChart
              isLoading={loading}
              data={(d?.byOrderType ?? []).map((r) => ({
                label: ORDER_TYPE_LABEL[r.type],
                value: Number(r.netSales),
              }))}
              ariaLabel="Net sales by order type"
              valueLabel="Net sales"
              format={money}
            />
            {d && d.byOrderType.length > 0 && (
              <ul className="mt-3 space-y-1 text-sm">
                {d.byOrderType.map((r) => (
                  <li key={r.type} className="flex justify-between text-stone-600">
                    <span>
                      {ORDER_TYPE_LABEL[r.type]} · {r.orders} orders
                    </span>
                    <span className="font-medium text-stone-900 tabular-nums">
                      {money(r.netSales)}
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
            <HBarChart
              isLoading={loading}
              data={(d?.byPaymentMethod ?? []).map((r) => ({
                label: PAYMENT_METHOD_LABEL[r.method],
                value: Number(r.amount),
              }))}
              ariaLabel="Payments collected by method"
              valueLabel="Collected"
              format={money}
            />
            {d && d.byPaymentMethod.length > 0 && (
              <ul className="mt-3 space-y-1 text-sm">
                {d.byPaymentMethod.map((r) => (
                  <li key={r.method} className="flex justify-between text-stone-600">
                    <span>
                      {PAYMENT_METHOD_LABEL[r.method]} · {r.count}
                    </span>
                    <span className="font-medium text-stone-900 tabular-nums">
                      {money(r.amount)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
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
            {loading ? (
              <Skeleton className="h-40 w-full" />
            ) : !d?.topProducts.length ? (
              <p className="py-6 text-center text-sm text-stone-500">No products sold yet.</p>
            ) : (
              <ol className="divide-y divide-stone-100">
                {d.topProducts.map((p, i) => (
                  <li key={p.productId} className="flex items-center gap-3 py-2.5 text-sm">
                    <span className="w-5 text-stone-400 tabular-nums">{i + 1}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium text-stone-900">{p.name}</span>
                      <span className="text-xs text-stone-500">
                        {p.category} · {p.quantity} sold
                      </span>
                    </span>
                    <span className="font-medium tabular-nums">{money(p.sales)}</span>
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
        {loading ? (
          <CardBody>
            <Skeleton className="h-32 w-full" />
          </CardBody>
        ) : !d?.cashiers.length ? (
          <CardBody className="text-sm text-stone-500">No staff activity in this period.</CardBody>
        ) : (
          <CashierTable rows={d.cashiers} />
        )}
      </Card>
    </>
  );
}
