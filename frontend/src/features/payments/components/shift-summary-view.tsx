import { useFormatters } from "@/features/settings";
import { PAYMENT_METHOD_LABEL, formatDateTime } from "@/lib/format";
import type { ShiftSummary } from "../types/payment.types";

/** Read-only shift reconciliation: collections per method and expected cash. */
export function ShiftSummaryView({ summary }: { summary: ShiftSummary }) {
  const { money, timeZone } = useFormatters();
  const { shift } = summary;
  return (
    <div className="space-y-4">
      <dl className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
        <ShiftSummaryStat label="Opened" value={formatDateTime(shift.openedAt, timeZone)} />
        <ShiftSummaryStat label="Opening cash" value={money(shift.openingCash)} />
        <ShiftSummaryStat label="Orders completed" value={String(summary.ordersCompleted)} />
        <ShiftSummaryStat label="Expected cash" value={money(summary.expectedCash)} strong />
      </dl>
      <div className="overflow-x-auto rounded-lg border border-stone-200">
        <table className="w-full text-sm">
          <caption className="sr-only">Collections by payment method</caption>
          <thead className="bg-stone-50 text-left text-xs text-stone-500 uppercase">
            <tr>
              <th scope="col" className="px-3 py-2">
                Method
              </th>
              <th scope="col" className="px-3 py-2 text-right">
                Payments
              </th>
              <th scope="col" className="px-3 py-2 text-right">
                Collected
              </th>
              <th scope="col" className="px-3 py-2 text-right">
                Refunded
              </th>
              <th scope="col" className="px-3 py-2 text-right">
                Net
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-100 tabular-nums">
            {summary.byMethod.map((methodSummary) => (
              <tr key={methodSummary.method}>
                <td className="px-3 py-2">{PAYMENT_METHOD_LABEL[methodSummary.method]}</td>
                <td className="px-3 py-2 text-right">{methodSummary.paymentCount}</td>
                <td className="px-3 py-2 text-right">{money(methodSummary.collected)}</td>
                <td className="px-3 py-2 text-right">{money(methodSummary.refunded)}</td>
                <td className="px-3 py-2 text-right font-medium">{money(methodSummary.net)}</td>
              </tr>
            ))}
          </tbody>
          <tfoot className="bg-stone-50 font-medium tabular-nums">
            <tr>
              <td className="px-3 py-2">Total</td>
              <td />
              <td className="px-3 py-2 text-right">{money(summary.totalCollected)}</td>
              <td className="px-3 py-2 text-right">{money(summary.totalRefunded)}</td>
              <td className="px-3 py-2 text-right">{money(summary.netCollected)}</td>
            </tr>
          </tfoot>
        </table>
      </div>
      <p className="text-xs text-stone-500">
        Card, QR and wallet amounts are recorded by staff and are not verified with a payment
        provider — reconcile them against your terminal or provider statements.
      </p>
      {shift.status === "CLOSED" && (
        <dl className="grid grid-cols-3 gap-3 text-sm">
          <ShiftSummaryStat label="Counted" value={money(shift.closingCash)} />
          <ShiftSummaryStat label="Expected" value={money(shift.expectedCash)} />
          <ShiftSummaryStat label="Variance" value={money(shift.variance)} strong />
        </dl>
      )}
    </div>
  );
}

function ShiftSummaryStat({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className="rounded-lg bg-stone-50 px-3 py-2">
      <dt className="text-xs text-stone-500">{label}</dt>
      <dd className={strong ? "font-semibold text-stone-900" : "text-stone-800"}>{value}</dd>
    </div>
  );
}
