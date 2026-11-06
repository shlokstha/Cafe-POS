import { useReducer } from "react";
import type { OrderType } from "@/types/api";
import type { DiscountInput } from "../types/order.types";
import { lineSignature, type DraftLine } from "../utils/cart";

export interface DraftCustomer {
  id: string | null;
  name: string;
  phone: string;
  address: string;
}

/**
 * Local POS UI state. Only the unsaved draft lives here; once an order is saved,
 * the server copy (TanStack Query) is the single source of truth.
 */
export interface PosState {
  orderType: OrderType;
  activeOrderId: string | null;
  lines: DraftLine[];
  tableId: string | null;
  guestCount: number | null;
  customer: DraftCustomer | null;
  deliveryFee: string | null;
  notes: string;
  discount: DiscountInput | null;
}

type Action =
  | { type: "setOrderType"; orderType: OrderType }
  | { type: "addLine"; line: Omit<DraftLine, "key"> }
  | { type: "updateLine"; key: string; line: Omit<DraftLine, "key"> }
  | { type: "setQuantity"; key: string; quantity: number }
  | { type: "removeLine"; key: string }
  | { type: "setTable"; tableId: string | null; guestCount?: number | null }
  | { type: "setCustomer"; customer: DraftCustomer | null }
  | { type: "setDeliveryFee"; fee: string | null }
  | { type: "setNotes"; notes: string }
  | { type: "setDiscount"; discount: DiscountInput | null }
  | { type: "openOrder"; orderId: string; orderType: OrderType }
  | { type: "reset"; keepType?: boolean };

const initial: PosState = {
  orderType: "DINE_IN",
  activeOrderId: null,
  lines: [],
  tableId: null,
  guestCount: null,
  customer: null,
  deliveryFee: null,
  notes: "",
  discount: null,
};

let counter = 0;
const newKey = () => `line-${Date.now()}-${counter++}`;

function reducer(state: PosState, action: Action): PosState {
  switch (action.type) {
    case "setOrderType":
      return {
        ...state,
        orderType: action.orderType,
        tableId: action.orderType === "DINE_IN" ? state.tableId : null,
      };
    case "addLine": {
      const sig = lineSignature(action.line);
      const existing = state.lines.find((l) => lineSignature(l) === sig);
      if (existing) {
        return {
          ...state,
          lines: state.lines.map((l) =>
            l.key === existing.key ? { ...l, quantity: l.quantity + action.line.quantity } : l,
          ),
        };
      }
      return { ...state, lines: [...state.lines, { ...action.line, key: newKey() }] };
    }
    case "updateLine":
      return {
        ...state,
        lines: state.lines.map((l) => (l.key === action.key ? { ...action.line, key: l.key } : l)),
      };
    case "setQuantity":
      return {
        ...state,
        lines:
          action.quantity <= 0
            ? state.lines.filter((l) => l.key !== action.key)
            : state.lines.map((l) =>
                l.key === action.key ? { ...l, quantity: Math.min(999, action.quantity) } : l,
              ),
      };
    case "removeLine":
      return { ...state, lines: state.lines.filter((l) => l.key !== action.key) };
    case "setTable":
      return {
        ...state,
        tableId: action.tableId,
        guestCount: action.guestCount ?? state.guestCount,
      };
    case "setCustomer":
      return { ...state, customer: action.customer };
    case "setDeliveryFee":
      return { ...state, deliveryFee: action.fee };
    case "setNotes":
      return { ...state, notes: action.notes };
    case "setDiscount":
      return { ...state, discount: action.discount };
    case "openOrder":
      return { ...initial, orderType: action.orderType, activeOrderId: action.orderId };
    case "reset":
      return { ...initial, orderType: action.keepType ? state.orderType : initial.orderType };
  }
}

export function usePosState(init?: Partial<PosState>) {
  return useReducer(reducer, { ...initial, ...init });
}
export type PosDispatch = ReturnType<typeof usePosState>[1];
