import { useReportFilters } from "../hooks/use-report-filters";
import { ReportPageLayout } from "../components/report-page-layout";
import { ErrorState } from "@/components/feedback/states";
import { Card, CardBody, CardHeader, Skeleton } from "@/components/ui";
import { useFormatters } from "@/features/settings";
import { PAYMENT_METHOD_LABEL } from "@/lib/format";
import { usePaymentReport } from "../hooks/use-reports";
import type { PaymentMethodRow, ReportRange } from "../types/report.types";
import { HorizontalBarChart } from "../components/report-charts";
import { ReportTable, type ReportTableColumn } from "../components/report-table";

function PaymentsReport({ range }: { range: ReportRange }) {
  const { money } = useFormatters();
  // Payments are not tied to an order type filter on the API.
  const paymentReportQuery = usePaymentReport({ from: range.from, to: range.to });
  const rows = paymentReportQuery.data?.methods ?? [];
  const totals = paymentReportQuery.data?.totals;

  const columns: ReportTableColumn<PaymentMethodRow>[] = [
    {
      header: "Method",
      cell: (paymentMethodRow) => PAYMENT_METHOD_LABEL[paymentMethodRow.method],
      footer: "Total",
    },
    {
      header: "Payments",
      align: "right",
      cell: (paymentMethodRow) => paymentMethodRow.paymentCount,
      footer: rows.reduce(
        (totalAmount, paymentMethodRow) => totalAmount + paymentMethodRow.paymentCount,
        0,
      ),
    },
    {
      header: "Collected",
      align: "right",
      cell: (paymentMethodRow) => money(paymentMethodRow.collected),
      footer: money(totals?.collected),
    },
    {
      header: "Refunds",
      align: "right",
      cell: (paymentMethodRow) => paymentMethodRow.refundCount,
      footer: rows.reduce(
        (totalAmount, paymentMethodRow) => totalAmount + paymentMethodRow.refundCount,
        0,
      ),
    },
    {
      header: "Refunded",
      align: "right",
      cell: (paymentMethodRow) => money(paymentMethodRow.refunded),
      footer: money(totals?.refunded),
    },
    {
      header: "Net",
      align: "right",
      cell: (paymentMethodRow) => (
        <span className="font-medium">{money(paymentMethodRow.net)}</span>
      ),
      footer: money(totals?.net),
    },
  ];

  if (paymentReportQuery.error)
    return (
      <ErrorState
        error={paymentReportQuery.error}
        onRetry={() => void paymentReportQuery.refetch()}
      />
    );

  return (
    <div className="space-y-6">
      <p className="text-sm text-stone-500">
        Collections are dated by when payments and refunds were recorded, and include every order
        status. The order-type filter does not apply here. Card, QR and wallet payments are recorded
        by staff, not verified with a provider.
      </p>
      <div className="grid gap-6 lg:grid-cols-5">
        <Card className="lg:col-span-2">
          <CardHeader title="Net collections by method" />
          <CardBody>
            <HorizontalBarChart
              isLoading={paymentReportQuery.isLoading}
              data={rows.map((paymentMethodRow) => ({
                label: PAYMENT_METHOD_LABEL[paymentMethodRow.method],
                value: Number(paymentMethodRow.net),
              }))}
              ariaLabel="Net collections by payment method; values listed in the table"
              valueLabel="Net"
              format={money}
            />
          </CardBody>
        </Card>
        <Card className="lg:col-span-3">
          <CardHeader title="Reconciliation" />
          {paymentReportQuery.isLoading ? (
            <CardBody>
              <Skeleton className="h-40 w-full" />
            </CardBody>
          ) : rows.length === 0 ? (
            <CardBody className="text-sm text-stone-500">
              No payments or refunds in this period.
            </CardBody>
          ) : (
            <ReportTable
              caption="Payments by method"
              columns={columns}
              rows={rows}
              rowKey={(paymentMethodRow) => paymentMethodRow.method}
              showFooter
            />
          )}
        </Card>
      </div>
    </div>
  );
}

export default function PaymentsReportPage() {
  const filters = useReportFilters();

  return (
    <ReportPageLayout
      title="Payments Report"
      description="Payment collections and payment method breakdowns."
      filters={filters}
      orderTypeDisabled
    >
      <PaymentsReport range={filters.range} />
    </ReportPageLayout>
  );
}
