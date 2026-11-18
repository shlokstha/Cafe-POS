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

type PosAction =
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

const initialPosState: PosState = {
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

let draftLineCounter = 0;
const createDraftLineKey = () => `line-${Date.now()}-${draftLineCounter++}`;

function posReducer(state: PosState, action: PosAction): PosState {
  switch (action.type) {
    case "setOrderType":
      return {
        ...state,
        orderType: action.orderType,
        tableId: action.orderType === "DINE_IN" ? state.tableId : null,
      };
    case "addLine": {
      const lineCustomizationSignature = lineSignature(action.line);
      const matchingDraftLine = state.lines.find((draftLine) => lineSignature(draftLine) === lineCustomizationSignature);
      if (matchingDraftLine) {
        return {
          ...state,
          lines: state.lines.map((draftLine) =>
            draftLine.key === matchingDraftLine.key ? { ...draftLine, quantity: draftLine.quantity + action.line.quantity } : draftLine,
          ),
        };
      }
      return { ...state, lines: [...state.lines, { ...action.line, key: createDraftLineKey() }] };
    }
    case "updateLine":
      return {
        ...state,
        lines: state.lines.map((draftLine) => (draftLine.key === action.key ? { ...action.line, key: draftLine.key } : draftLine)),
      };
    case "setQuantity":
      return {
        ...state,
        lines:
          action.quantity <= 0
            ? state.lines.filter((draftLine) => draftLine.key !== action.key)
            : state.lines.map((draftLine) =>
                draftLine.key === action.key ? { ...draftLine, quantity: Math.min(999, action.quantity) } : draftLine,
              ),
      };
    case "removeLine":
      return { ...state, lines: state.lines.filter((draftLine) => draftLine.key !== action.key) };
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
      return { ...initialPosState, orderType: action.orderType, activeOrderId: action.orderId };
    case "reset":
      return { ...initialPosState, orderType: action.keepType ? state.orderType : initialPosState.orderType };
  }
}

export function usePosState(initialStateOverrides?: Partial<PosState>) {
  return useReducer(posReducer, { ...initialPosState, ...initialStateOverrides });
}
export type PosDispatch = ReturnType<typeof usePosState>[1];
