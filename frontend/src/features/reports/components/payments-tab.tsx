import { ErrorState } from "@/components/feedback/states";
import { Card, CardBody, CardHeader, Skeleton } from "@/components/ui";
import { useFormatters } from "@/features/settings";
import { PAYMENT_METHOD_LABEL } from "@/lib/format";
import { usePaymentReport } from "../hooks/use-reports";
import type { PaymentMethodRow, ReportRange } from "../types/report.types";
import { HBarChart } from "./charts";
import { SimpleTable, type SimpleColumn } from "./simple-table";

export function PaymentsTab({ range }: { range: ReportRange }) {
  const { money } = useFormatters();
  // Payments are not tied to an order type filter on the API.
  const query = usePaymentReport({ from: range.from, to: range.to });
  const rows = query.data?.methods ?? [];
  const totals = query.data?.totals;

  const columns: SimpleColumn<PaymentMethodRow>[] = [
    { header: "Method", cell: (r) => PAYMENT_METHOD_LABEL[r.method], footer: "Total" },
    {
      header: "Payments",
      align: "right",
      cell: (r) => r.paymentCount,
      footer: rows.reduce((s, r) => s + r.paymentCount, 0),
    },
    {
      header: "Collected",
      align: "right",
      cell: (r) => money(r.collected),
      footer: money(totals?.collected),
    },
    {
      header: "Refunds",
      align: "right",
      cell: (r) => r.refundCount,
      footer: rows.reduce((s, r) => s + r.refundCount, 0),
    },
    {
      header: "Refunded",
      align: "right",
      cell: (r) => money(r.refunded),
      footer: money(totals?.refunded),
    },
    {
      header: "Net",
      align: "right",
      cell: (r) => <span className="font-medium">{money(r.net)}</span>,
      footer: money(totals?.net),
    },
  ];

  if (query.error) return <ErrorState error={query.error} onRetry={() => void query.refetch()} />;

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
            <HBarChart
              isLoading={query.isLoading}
              data={rows.map((r) => ({
                label: PAYMENT_METHOD_LABEL[r.method],
                value: Number(r.net),
              }))}
              ariaLabel="Net collections by payment method; values listed in the table"
              valueLabel="Net"
              format={money}
            />
          </CardBody>
        </Card>
        <Card className="lg:col-span-3">
          <CardHeader title="Reconciliation" />
          {query.isLoading ? (
            <CardBody>
              <Skeleton className="h-40 w-full" />
            </CardBody>
          ) : rows.length === 0 ? (
            <CardBody className="text-sm text-stone-500">
              No payments or refunds in this period.
            </CardBody>
          ) : (
            <SimpleTable
              caption="Payments by method"
              columns={columns}
              rows={rows}
              rowKey={(r) => r.method}
              showFooter
            />
          )}
        </Card>
      </div>
    </div>
  );
}
