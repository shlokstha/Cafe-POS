import type { OrderStatus, OrderType, PaymentMethod, PaymentStatus, Role } from "@/types/api";

export interface MoneyFormat {
  symbol: string;
}

/** Formats a decimal string for display. Display only — never used for arithmetic sent to the API. */
export function formatMoney(
  value: string | number | null | undefined,
  moneyFormat: MoneyFormat = { symbol: "" },
) {
  const numericAmount = Number(value ?? 0);
  const formatted = new Intl.NumberFormat("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number.isFinite(numericAmount) ? numericAmount : 0);
  return moneyFormat.symbol ? `${moneyFormat.symbol} ${formatted}` : formatted;
}

export function formatDateTime(value: string | Date | null | undefined, timeZone?: string) {
  if (!value) return "—";
  return new Intl.DateTimeFormat("en-GB", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone,
  }).format(new Date(value));
}

export function formatDate(value: string | Date | null | undefined, timeZone?: string) {
  if (!value) return "—";
  return new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeZone }).format(
    new Date(value),
  );
}

export function formatTime(value: string | Date | null | undefined, timeZone?: string) {
  if (!value) return "—";
  return new Intl.DateTimeFormat("en-GB", { timeStyle: "short", timeZone }).format(new Date(value));
}

/** Today's date (YYYY-MM-DD) in the given zone. */
export function todayIn(timeZone?: string) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

export function shiftDay(day: string, days: number) {
  const shiftedDate = new Date(`${day}T00:00:00Z`);
  shiftedDate.setUTCDate(shiftedDate.getUTCDate() + days);
  return shiftedDate.toISOString().slice(0, 10);
}

export const ORDER_TYPE_LABEL: Record<OrderType, string> = {
  DINE_IN: "Dine-in",
  TAKEAWAY: "Takeaway",
  DELIVERY: "Delivery",
};

export const ORDER_STATUS_LABEL: Record<OrderStatus, string> = {
  OPEN: "Open",
  HELD: "Held",
  COMPLETED: "Completed",
  CANCELLED: "Cancelled",
  MERGED: "Merged",
};

export const PAYMENT_STATUS_LABEL: Record<PaymentStatus, string> = {
  UNPAID: "Unpaid",
  PARTIALLY_PAID: "Partially paid",
  PAID: "Paid",
  PARTIALLY_REFUNDED: "Partially refunded",
  REFUNDED: "Refunded",
};

export const PAYMENT_METHOD_LABEL: Record<PaymentMethod, string> = {
  CASH: "Cash",
  CARD: "Card",
  QR: "QR",
  WALLET: "Wallet",
  OTHER: "Other",
};

export const ROLE_LABEL: Record<Role, string> = {
  OWNER: "Owner",
  MANAGER: "Manager",
  CASHIER: "Cashier",
};
