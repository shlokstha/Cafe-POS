import type { Money, OrderType, PaymentMethod, Role } from "@/types/api";

export interface ReportRange {
  from?: string;
  to?: string;
  orderType?: OrderType;
}

export type SalesGroupBy = "day" | "week" | "month";

export interface SalesPoint {
  period: string;
  orders: number;
  grossSales: Money;
  discounts: Money;
  netSales: Money;
  tax: Money;
  totalBilled: Money;
}

export interface SalesReport {
  range: { from: string; to: string };
  groupBy: SalesGroupBy;
  series: SalesPoint[];
}

/** Purchase-based estimate returned by /reports/profit-loss, not stock valuation or COGS. */
export interface ProfitLossReport {
  range: { from: string; to: string };
  grossSales: Money;
  discounts: Money;
  netSales: Money;
  serviceCharges: Money;
  deliveryFees: Money;
  revenue: Money;
  refunds: Money;
  inventoryPurchases: Money;
  operatingExpenses: Money;
  totalCosts: Money;
  profitLoss: Money;
  purchaseCount: number;
  expenseCount: number;
}

export interface ProductRow {
  productId: string;
  name: string;
  category: string;
  quantity: number;
  sales: Money;
  orders: number;
}

export interface CategoryRow {
  categoryId: string;
  name: string;
  quantity: number;
  sales: Money;
}

export interface ProductReport {
  range: { from: string; to: string };
  products: ProductRow[];
  categories: CategoryRow[];
}

export interface PaymentMethodRow {
  method: PaymentMethod;
  paymentCount: number;
  collected: Money;
  refundCount: number;
  refunded: Money;
  net: Money;
}

export interface PaymentReport {
  range: { from: string; to: string };
  methods: PaymentMethodRow[];
  totals: { collected: Money; refunded: Money; net: Money };
}

export interface CashierRow {
  user: { id: string; name: string; role: Role };
  orders: number;
  netSales: Money;
  paymentsCount: number;
  collected: Money;
  refundsIssued: Money;
}
