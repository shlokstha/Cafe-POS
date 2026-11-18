import { Info } from "lucide-react";
import { METRIC_DEFINITIONS } from "./metric-definitions";

const METRIC_LABELS: Record<keyof typeof METRIC_DEFINITIONS, string> = {
  grossSales: "Gross sales",
  discounts: "Discounts",
  netSales: "Net sales",
  serviceCharges: "Service charges",
  tax: "Tax",
  deliveryFees: "Delivery fees",
  totalBilled: "Total billed",
  orders: "Orders",
  averageOrderValue: "Avg order value",
  collections: "Collections",
  refunds: "Refunds",
  netCollections: "Net collections",
  expenses: "Expenses",
  inventoryPurchases: "Inventory purchases",
  profitLoss: "Profit / loss (purchase-based)",
  cancelledOrders: "Cancelled orders",
  openOrders: "Open orders",
  productSales: "Product / category sales",
};

export function MetricDefinitionsPanel() {
  return (
    <details className="group rounded-xl border border-stone-200 bg-white shadow-sm">
      <summary className="flex cursor-pointer list-none items-center gap-2 px-5 py-3 text-sm font-medium text-stone-700">
        <Info className="size-4 text-stone-400" aria-hidden />
        Metric definitions
        <span className="ml-auto text-xs text-stone-400 group-open:hidden">Show</span>
        <span className="ml-auto hidden text-xs text-stone-400 group-open:inline">Hide</span>
      </summary>
      <dl className="grid gap-x-8 gap-y-3 border-t border-stone-100 px-5 py-4 text-sm sm:grid-cols-2">
        {(Object.keys(METRIC_DEFINITIONS) as (keyof typeof METRIC_DEFINITIONS)[]).map((metricKey) => (
          <div key={metricKey}>
            <dt className="font-medium text-stone-800">{METRIC_LABELS[metricKey]}</dt>
            <dd className="text-stone-500">{METRIC_DEFINITIONS[metricKey]}</dd>
          </div>
        ))}
      </dl>
      <p className="border-t border-stone-100 px-5 py-3 text-xs text-stone-500">
        Sales figures are dated by order completion; collections and refunds by when they happened.
        These timestamps follow the business time zone. Expenses and purchases use their recorded
        calendar date.
      </p>
    </details>
  );
}
