import type { CashierRow, ProductRow, SalesPoint } from "@/features/reports";
import type { Money, OrderType, PaymentMethod } from "@/types/api";

export interface DashboardSummary {
  orders: number;
  grossSales: Money;
  discounts: Money;
  netSales: Money;
  serviceCharges: Money;
  tax: Money;
  deliveryFees: Money;
  totalBilled: Money;
  averageOrderValue: Money;
  collections: Money;
  refunds: Money;
  refundCount: number;
  netCollections: Money;
  expenses: Money;
  expenseCount: number;
  inventoryPurchases: Money;
  inventoryPurchaseCount: number;
  cancelledOrders: number;
  openOrders: number;
}

export interface Dashboard {
  range: { from: string; to: string };
  summary: DashboardSummary;
  byOrderType: { type: OrderType; orders: number; netSales: Money; totalBilled: Money }[];
  byPaymentMethod: { method: PaymentMethod; count: number; amount: Money }[];
  topProducts: ProductRow[];
  salesTrend: SalesPoint[];
  cashiers: CashierRow[];
}
