import type {
  ListParams,
  Money,
  OrderStatus,
  OrderType,
  PaginationMeta,
  PaymentMethod,
} from "@/types/api";

export interface PaymentRefund {
  id: string;
  amount: Money;
  method: PaymentMethod;
  reason: string;
  createdAt: string;
}

export interface Payment {
  id: string;
  order: { id: string; orderNumber: string; type: OrderType; status: OrderStatus };
  method: PaymentMethod;
  amount: Money;
  tenderedAmount: Money | null;
  changeAmount: Money;
  reference: string | null;
  amountRefunded: Money;
  refundable: Money;
  receivedBy: { id: string; name: string };
  shiftId: string | null;
  refunds: PaymentRefund[];
  /** Always false: card/QR/wallet payments are recorded, not verified with a provider. */
  verified: boolean;
  createdAt: string;
}

export interface PaymentQueryParams extends ListParams {
  method?: PaymentMethod;
  receivedById?: string;
  shiftId?: string;
  from?: string;
  to?: string;
}

export interface PaymentListResult {
  items: Payment[];
  meta: PaginationMeta;
  totals: { collected: Money; refunded: Money };
}

/** A refund event, dated independently of its original payment. */
export interface RefundRecord extends PaymentRefund {
  issuedBy: { id: string; name: string };
  payment: Pick<Payment, "id" | "amount" | "amountRefunded" | "method" | "order">;
}

export interface RefundQueryParams extends ListParams {
  method?: PaymentMethod;
  from?: string;
  to?: string;
}

export interface RefundListResult {
  items: RefundRecord[];
  meta: PaginationMeta;
  totalAmount: Money;
}

export interface RecordPaymentPayload {
  method: PaymentMethod;
  amount: Money;
  tenderedAmount?: Money | null;
  reference?: string | null;
  idempotencyKey: string;
}

export interface RefundPayload {
  amount: Money;
  method?: PaymentMethod;
  reason: string;
  idempotencyKey: string;
}

/** Minimal payment shape needed to issue a refund (works for list rows and order-detail payments). */
export interface RefundablePayment {
  id: string;
  method: PaymentMethod;
  amount: Money;
  amountRefunded: Money;
  orderNumber?: string;
}

// ─── Shifts ──────────────────────────────────────────────────────────────────

export interface Shift {
  id: string;
  user: { id: string; name: string };
  status: "OPEN" | "CLOSED";
  openingCash: Money;
  closingCash: Money | null;
  expectedCash: Money | null;
  variance: Money | null;
  notes: string | null;
  openedAt: string;
  closedAt: string | null;
}

export interface ShiftMethodSummary {
  method: PaymentMethod;
  paymentCount: number;
  collected: Money;
  refundCount: number;
  refunded: Money;
  net: Money;
}

export interface ShiftSummary {
  shift: Shift;
  byMethod: ShiftMethodSummary[];
  totalCollected: Money;
  totalRefunded: Money;
  netCollected: Money;
  expectedCash: Money;
  ordersCompleted: number;
}

export interface ShiftQueryParams extends ListParams {
  userId?: string;
  status?: "OPEN" | "CLOSED";
}
