import { Badge, type BadgeTone } from "@/components/ui";
import {
  ORDER_STATUS_LABEL,
  ORDER_TYPE_LABEL,
  PAYMENT_METHOD_LABEL,
  PAYMENT_STATUS_LABEL,
  ROLE_LABEL,
} from "@/lib/format";
import type { OrderStatus, OrderType, PaymentMethod, PaymentStatus, Role } from "@/types/api";

export function ActiveBadge({ active, archived }: { active: boolean; archived?: boolean }) {
  if (archived) return <Badge tone="neutral">Archived</Badge>;
  return active ? <Badge tone="success">Active</Badge> : <Badge tone="warning">Inactive</Badge>;
}

const orderStatusTone: Record<OrderStatus, BadgeTone> = {
  OPEN: "info",
  HELD: "warning",
  COMPLETED: "success",
  CANCELLED: "danger",
  MERGED: "neutral",
};
export const OrderStatusBadge = ({ status }: { status: OrderStatus }) => (
  <Badge tone={orderStatusTone[status]}>{ORDER_STATUS_LABEL[status]}</Badge>
);

const paymentStatusTone: Record<PaymentStatus, BadgeTone> = {
  UNPAID: "neutral",
  PARTIALLY_PAID: "warning",
  PAID: "success",
  PARTIALLY_REFUNDED: "violet",
  REFUNDED: "danger",
};
export const PaymentStatusBadge = ({ status }: { status: PaymentStatus }) => (
  <Badge tone={paymentStatusTone[status]}>{PAYMENT_STATUS_LABEL[status]}</Badge>
);

const orderTypeTone: Record<OrderType, BadgeTone> = {
  DINE_IN: "brand",
  TAKEAWAY: "info",
  DELIVERY: "violet",
};
export const OrderTypeBadge = ({ type }: { type: OrderType }) => (
  <Badge tone={orderTypeTone[type]}>{ORDER_TYPE_LABEL[type]}</Badge>
);

export const PaymentMethodBadge = ({ method }: { method: PaymentMethod }) => (
  <Badge tone="neutral">{PAYMENT_METHOD_LABEL[method]}</Badge>
);

const roleTone: Record<Role, BadgeTone> = { OWNER: "brand", MANAGER: "info", CASHIER: "neutral" };
export const RoleBadge = ({ role }: { role: Role }) => (
  <Badge tone={roleTone[role]}>{ROLE_LABEL[role]}</Badge>
);
