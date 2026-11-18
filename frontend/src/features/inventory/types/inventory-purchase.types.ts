import type { ListParams, Money, PaginationMeta, PaymentMethod } from "@/types/api";

export interface InventoryPurchase {
  id: string;
  itemName: string;
  quantity: string;
  unit: string;
  unitCost: Money;
  totalCost: Money;
  purchaseDate: string;
  paymentMethod: PaymentMethod;
  vendor: string | null;
  notes: string | null;
  receiptUrl: string | null;
  createdBy: { id: string; name: string };
  createdAt: string;
  updatedAt: string;
}

export interface InventoryPurchaseQueryParams extends ListParams {
  from?: string;
  to?: string;
  paymentMethod?: PaymentMethod;
}

export interface InventoryPurchaseListResult {
  items: InventoryPurchase[];
  meta: PaginationMeta;
  totalCost: Money;
  allTimeTotalCost: Money;
}

export interface InventoryPurchasePayload {
  itemName: string;
  quantity: string;
  unitCost: Money;
  purchaseDate: string;
  paymentMethod: PaymentMethod;
  vendor?: string | null;
  notes?: string | null;
  receiptUrl?: string | null;
}
