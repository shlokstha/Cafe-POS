/** Plain-language metric definitions, mirroring backend/src/modules/reports/report.service.ts. */
export const METRIC_DEFINITIONS = {
  grossSales:
    "Item prices (incl. add-ons) on completed orders, before discounts, tax, service charge and delivery fees.",
  discounts: "Order-level discounts applied to completed orders.",
  netSales: "Gross sales minus discounts — revenue before tax, service charge and delivery fees.",
  serviceCharges: "Service charges added to completed orders.",
  tax: "Tax charged on completed orders.",
  deliveryFees: "Delivery fees on completed orders (not taxed).",
  totalBilled: "Net sales + service charges + tax + delivery fees — what customers were billed.",
  orders: "Number of orders completed in the period.",
  averageOrderValue: "Net sales divided by the number of completed orders.",
  collections: "Payments recorded in the period, by when they were taken (any order status).",
  refunds: "Refunds issued in the period, by when they were issued.",
  netCollections: "Collections minus refunds — the money that actually stayed in.",
  expenses: "Expenses whose expense date falls in the period.",
  cancelledOrders: "Orders cancelled in the period.",
  openOrders: "Orders currently open or held (not limited to the period).",
  productSales: "Item line totals on completed orders, before order-level discounts.",
} as const;

export type MetricKey = keyof typeof METRIC_DEFINITIONS;
