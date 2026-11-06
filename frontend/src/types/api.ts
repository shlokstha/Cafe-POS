export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface ApiResponse<T> {
  success: true;
  message: string;
  data: T;
  meta?: PaginationMeta;
}

export interface Paginated<T> {
  items: T[];
  meta: PaginationMeta;
}

export type SortOrder = "asc" | "desc";

export interface ListParams {
  page: number;
  limit: number;
  search?: string;
  sortBy?: string;
  sortOrder?: SortOrder;
}

export type OrderType = "DINE_IN" | "TAKEAWAY" | "DELIVERY";
export type OrderStatus = "OPEN" | "HELD" | "COMPLETED" | "CANCELLED" | "MERGED";
export type PaymentStatus =
  | "UNPAID"
  | "PARTIALLY_PAID"
  | "PAID"
  | "PARTIALLY_REFUNDED"
  | "REFUNDED";
export type PaymentMethod = "CASH" | "CARD" | "QR" | "WALLET" | "OTHER";
export type Role = "OWNER" | "MANAGER" | "CASHIER";
/** Monetary values travel as fixed 2-decimal strings to avoid float rounding. */
export type Money = string;
