import type {
  ListParams,
  Money,
  OrderStatus,
  OrderType,
  PaymentMethod,
  PaymentStatus,
  Paginated,
} from "@/types/api";
import type { BusinessSettings } from "@/features/settings";
import type { DiscountTypeValue } from "./discount.types";

export type { DiscountTypeValue };

// ─── Catalog (POS menu) ──────────────────────────────────────────────────────

export interface CatalogVariant {
  id: string;
  name: string;
  price: Money;
  isDefault: boolean;
}

export interface CatalogAddon {
  id: string;
  name: string;
  price: Money;
  isDefault: boolean;
}

export interface CatalogAddonGroup {
  id: string;
  name: string;
  selectionType: "SINGLE" | "MULTIPLE";
  isRequired: boolean;
  minSelections: number;
  maxSelections: number | null;
  addons: CatalogAddon[];
}

export interface CatalogProduct {
  id: string;
  name: string;
  description: string | null;
  imageUrl: string | null;
  categoryId: string;
  basePrice: Money;
  pricingMode: "BASE_PRICE" | "VARIANT_REQUIRED";
  isTaxable: boolean;
  isAvailable: boolean;
  availableOrderTypes: OrderType[];
  variants: CatalogVariant[];
  addonGroups: CatalogAddonGroup[];
}

// ─── Requests ────────────────────────────────────────────────────────────────

export interface AddonSelection {
  addonGroupId: string;
  addonId: string;
}

/** What the API accepts for a line: ids, quantity and notes only — never prices. */
export interface OrderItemInput {
  productId: string;
  variantId?: string | null;
  quantity: number;
  notes?: string | null;
  addons: AddonSelection[];
}

export interface DiscountInput {
  type: DiscountTypeValue;
  value: Money;
  reason?: string | null;
}

export interface OrderHeaderInput {
  tableId?: string | null;
  customerId?: string | null;
  customerName?: string | null;
  customerPhone?: string | null;
  deliveryAddress?: string | null;
  deliveryFee?: Money;
  guestCount?: number | null;
  notes?: string | null;
}

export interface CreateOrderPayload extends OrderHeaderInput {
  type: OrderType;
  items: OrderItemInput[];
  discount?: DiscountInput | null;
  hold?: boolean;
}

export interface QuotePayload {
  type: OrderType;
  items: OrderItemInput[];
  discount?: DiscountInput | null;
  deliveryFee?: Money;
}

export interface OrderQuote {
  items: { unitPrice: Money; lineTotal: Money }[];
  subtotal: Money;
  discountAmount: Money;
  serviceChargeRate: Money;
  serviceChargeAmount: Money;
  taxRate: Money;
  taxAmount: Money;
  deliveryFee: Money;
  total: Money;
}

export interface OrderQueryParams extends ListParams {
  status?: OrderStatus | string;
  type?: OrderType;
  paymentStatus?: PaymentStatus;
  tableId?: string;
  customerId?: string;
  createdById?: string;
  from?: string;
  to?: string;
}

// ─── Responses ───────────────────────────────────────────────────────────────

export interface UserRef {
  id: string;
  name: string;
}

export interface OrderListItem {
  id: string;
  orderNumber: string;
  type: OrderType;
  status: OrderStatus;
  paymentStatus: PaymentStatus;
  table: { id: string; name: string; section: string | null } | null;
  customer: { id: string; name: string; phone: string | null } | null;
  customerName: string | null;
  itemCount: number;
  subtotal: Money;
  discountAmount: Money;
  total: Money;
  amountPaid: Money;
  amountRefunded: Money;
  balanceDue: Money;
  createdBy: UserRef;
  createdAt: string;
  completedAt: string | null;
}

export interface DiscountOrder
  extends Pick<
    OrderListItem,
    | "id"
    | "orderNumber"
    | "type"
    | "status"
    | "paymentStatus"
    | "subtotal"
    | "discountAmount"
    | "total"
    | "amountPaid"
    | "createdBy"
    | "createdAt"
    | "completedAt"
  > {
  discountType: DiscountTypeValue | null;
  discountValue: Money | null;
  discountReason: string | null;
}

export interface DiscountListResult extends Paginated<DiscountOrder> {
  totalAmount: Money;
}

export interface OrderItemAddon {
  id: string;
  addonId: string;
  addonGroupId: string;
  addonName: string;
  groupName: string;
  price: Money;
}

export interface OrderItem {
  id: string;
  productId: string;
  variantId: string | null;
  productName: string;
  categoryName: string;
  variantName: string | null;
  basePrice: Money;
  addonsPrice: Money;
  unitPrice: Money;
  quantity: number;
  kitchenQuantity: number;
  lineTotal: Money;
  isTaxable: boolean;
  notes: string | null;
  addons: OrderItemAddon[];
}

export interface OrderPayment {
  id: string;
  method: PaymentMethod;
  amount: Money;
  tenderedAmount: Money | null;
  changeAmount: Money;
  reference: string | null;
  amountRefunded: Money;
  receivedBy: UserRef;
  createdAt: string;
  refunds: {
    id: string;
    amount: Money;
    method: PaymentMethod;
    reason: string;
    issuedBy: UserRef;
    createdAt: string;
  }[];
}

export interface OrderDetail {
  id: string;
  orderNumber: string;
  type: OrderType;
  status: OrderStatus;
  paymentStatus: PaymentStatus;
  table: { id: string; name: string; section: string | null } | null;
  customer: {
    id: string;
    name: string;
    phone: string | null;
    email: string | null;
    address: string | null;
  } | null;
  customerName: string | null;
  customerPhone: string | null;
  deliveryAddress: string | null;
  guestCount: number | null;
  notes: string | null;
  items: OrderItem[];
  subtotal: Money;
  kitchenOrders: {
    id: string;
    status: "SENDING" | "SENT" | "UNCONFIRMED";
    printerName: string;
    createdAt: string;
    itemCount: number;
  }[];
  discountType: DiscountTypeValue | null;
  discountValue: Money | null;
  discountAmount: Money;
  discountReason: string | null;
  serviceChargeRate: Money;
  serviceChargeAmount: Money;
  taxRate: Money;
  taxAmount: Money;
  deliveryFee: Money;
  total: Money;
  amountPaid: Money;
  amountRefunded: Money;
  balanceDue: Money;
  payments: OrderPayment[];
  statusHistory: {
    id: string;
    fromStatus: OrderStatus | null;
    toStatus: OrderStatus;
    note: string | null;
    changedBy: UserRef;
    createdAt: string;
  }[];
  createdBy: UserRef;
  cancelledBy: UserRef | null;
  cancelReason: string | null;
  mergedIntoId: string | null;
  receiptPrintCount: number;
  heldAt: string | null;
  completedAt: string | null;
  cancelledAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface OrderReceipt {
  order: OrderDetail;
  business: BusinessSettings;
}

export interface KitchenPrintResult {
  sent: boolean;
  reason?: "NO_PRINTER" | "NO_NEW_ITEMS" | "UNCONFIRMED";
  kitchenOrderId?: string;
  order: OrderDetail;
}
