import { useReportFilters } from "../hooks/use-report-filters";
import { ReportPageLayout } from "../components/report-page-layout";
import { ErrorState } from "@/components/feedback/states";
import { Card, CardBody, CardHeader, Skeleton } from "@/components/ui";
import { useFormatters } from "@/features/settings";
import { cn } from "@/lib/cn";
import { useProfitLossReport } from "../hooks/use-reports";
import type { ProfitLossReport, ReportRange } from "../types/report.types";

const profitLossBreakdownRows: {
  key: keyof Pick<
    ProfitLossReport,
    | "grossSales"
    | "discounts"
    | "netSales"
    | "serviceCharges"
    | "deliveryFees"
    | "revenue"
    | "refunds"
    | "inventoryPurchases"
    | "operatingExpenses"
    | "totalCosts"
  >;
  label: string;
  deduction?: boolean;
  emphasis?: boolean;
}[] = [
  { key: "grossSales", label: "Gross sales" },
  { key: "discounts", label: "Discounts", deduction: true },
  { key: "netSales", label: "Net sales", emphasis: true },
  { key: "serviceCharges", label: "Service charges" },
  { key: "deliveryFees", label: "Delivery fees" },
  { key: "revenue", label: "Revenue (excluding tax)", emphasis: true },
  { key: "refunds", label: "Recorded refunds", deduction: true },
  { key: "inventoryPurchases", label: "Inventory purchases", deduction: true },
  { key: "operatingExpenses", label: "Operating expenses", deduction: true },
  { key: "totalCosts", label: "Total purchases + operating expenses", emphasis: true },
];

function ProfitLossReport({ range }: { range: Omit<ReportRange, "orderType"> }) {
  const { money } = useFormatters();
  const profitLossReportQuery = useProfitLossReport({ from: range.from, to: range.to });
  const report = profitLossReportQuery.data;

  if (profitLossReportQuery.error)
    return (
      <ErrorState
        error={profitLossReportQuery.error}
        onRetry={() => void profitLossReportQuery.refetch()}
      />
    );
  if (!report) {
    return (
      <div className="space-y-4" role="status" aria-label="Loading profit and loss report">
        <Skeleton className="h-32 w-full" />
        <Skeleton className="h-72 w-full" />
      </div>
    );
  }

  const isLoss = report.profitLoss.startsWith("-");
  const isBreakEven = report.profitLoss === "0.00";
  const resultLabel = isBreakEven ? "Break-even" : isLoss ? "Estimated loss" : "Estimated profit";

  return (
    <div className="space-y-6" aria-busy={profitLossReportQuery.isFetching}>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[
          {
            label: "Revenue (excluding tax)",
            value: report.revenue,
            detail: "Completed orders, after discounts",
          },
          {
            label: "Inventory purchase cost",
            value: report.inventoryPurchases,
            detail: `${report.purchaseCount} purchase ${report.purchaseCount === 1 ? "record" : "records"}`,
          },
          {
            label: "Operating expenses",
            value: report.operatingExpenses,
            detail: `${report.expenseCount} expense ${report.expenseCount === 1 ? "record" : "records"}`,
          },
        ].map(({ label, value, detail }) => (
          <Card key={label}>
            <CardBody>
              <p className="text-sm text-stone-500">{label}</p>
              <p className="mt-2 text-2xl font-semibold tracking-tight tabular-nums">
                {money(value)}
              </p>
              <p className="mt-1 text-xs text-stone-500">{detail}</p>
            </CardBody>
          </Card>
        ))}
        <Card
          className={cn(
            isLoss
              ? "border-rose-200 bg-rose-50"
              : isBreakEven
                ? "bg-stone-50"
                : "border-emerald-200 bg-emerald-50",
          )}
        >
          <CardBody>
            <p className="text-sm text-stone-600">{resultLabel}</p>
            <p
              className={cn(
                "mt-2 text-2xl font-semibold tracking-tight tabular-nums",
                isLoss ? "text-rose-800" : isBreakEven ? "text-stone-800" : "text-emerald-800",
              )}
            >
              {money(report.profitLoss)}
            </p>
            <p className="mt-1 text-xs text-stone-600">Purchase-based, after refunds and costs</p>
          </CardBody>
        </Card>
      </div>

      <Card>
        <CardHeader
          title="Profit / loss breakdown"
          description={`All order types · ${report.range.from} to ${report.range.to}`}
        />
        <CardBody>
          <dl className="divide-y divide-stone-100">
            {profitLossBreakdownRows.map(({ key, label, deduction, emphasis }) => (
              <div
                key={key}
                className={cn(
                  "flex items-center justify-between gap-4 py-3 text-sm",
                  emphasis && "font-semibold",
                )}
              >
                <dt className={emphasis ? "text-stone-900" : "text-stone-600"}>{label}</dt>
                <dd className="shrink-0 tabular-nums">
                  {deduction ? "− " : ""}
                  {money(report[key])}
                </dd>
              </div>
            ))}
            <div className="flex items-center justify-between gap-4 py-4 font-semibold">
              <dt>{resultLabel}</dt>
              <dd
                className={cn(
                  "tabular-nums",
                  isLoss ? "text-rose-800" : isBreakEven ? "text-stone-800" : "text-emerald-800",
                )}
              >
                {money(report.profitLoss)}
              </dd>
            </div>
          </dl>
        </CardBody>
      </Card>

      <div className="rounded-xl border border-amber-200 bg-amber-50 px-5 py-4 text-sm text-amber-950">
        <p className="font-medium">How this estimate works</p>
        <p className="mt-1">
          Revenue − recorded refunds − inventory purchases − operating expenses.
        </p>
        <p className="mt-2 leading-relaxed">
          Inventory purchases are deducted in full on their purchase date, even if some items have
          not been used or sold. This is not a stock valuation or cost-of-goods-sold report. Revenue
          excludes tax collected; refunds are deducted at their full recorded amount, including any
          refunded tax. Sales use the completion date, refunds use the issue date, and costs use the
          recorded purchase or expense date. Only recorded costs are included.
        </p>
      </div>
    </div>
  );
}

export default function ProfitLossReportPage() {
  const filters = useReportFilters();

  return (
    <ReportPageLayout
      title="Profit / Loss Report"
      description="Revenue, purchase costs, expenses and profit / loss."
      filters={filters}
      orderTypeDisabled
    >
      <ProfitLossReport range={filters.range} />
    </ReportPageLayout>
  );
}
