import type { ListParams, Money, OrderStatus, OrderType, PaymentStatus } from "@/types/api";

export interface Customer {
  id: string;
  name: string;
  phone: string | null;
  email: string | null;
  address: string | null;
  notes: string | null;
  orderCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface CustomerDetail extends Customer {
  /** Completed order totals minus refunds. */
  totalSpent: Money;
}

export interface CustomerOrder {
  id: string;
  orderNumber: string;
  type: OrderType;
  status: OrderStatus;
  paymentStatus: PaymentStatus;
  total: Money;
  createdAt: string;
}

export type CustomerQueryParams = ListParams;

export interface CustomerPayload {
  name: string;
  phone?: string | null;
  email?: string | null;
  address?: string | null;
  notes?: string | null;
}
