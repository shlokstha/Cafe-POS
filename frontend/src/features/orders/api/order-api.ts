import { deleteData, getData, getPage, patchData, postData, putData } from "@/lib/http";
import type { OrderType } from "@/types/api";
import type {
  CatalogProduct,
  CreateOrderPayload,
  DiscountInput,
  OrderDetail,
  OrderHeaderInput,
  OrderItemInput,
  OrderListItem,
  OrderQueryParams,
  OrderQuote,
  OrderReceipt,
  QuotePayload,
} from "../types/order.types";

export const orderKeys = {
  all: ["orders"] as const,
  lists: () => [...orderKeys.all, "list"] as const,
  list: (params: OrderQueryParams) => [...orderKeys.lists(), params] as const,
  active: () => [...orderKeys.all, "active"] as const,
  details: () => [...orderKeys.all, "detail"] as const,
  detail: (id: string) => [...orderKeys.details(), id] as const,
  receipt: (id: string) => [...orderKeys.all, "receipt", id] as const,
  quote: (payload: QuotePayload) => [...orderKeys.all, "quote", payload] as const,
};

/** The POS catalog lives under the products key so menu edits refresh it. */
export const catalogKeys = {
  all: ["products", "catalog"] as const,
  byType: (type: OrderType) => [...catalogKeys.all, type] as const,
};

export const orderApi = {
  catalog: (orderType: OrderType) =>
    getData<CatalogProduct[]>("/products/catalog", { params: { orderType } }),
  list: (params: OrderQueryParams, signal?: AbortSignal) =>
    getPage<OrderListItem>("/orders", params, { signal }),
  active: () => getData<OrderListItem[]>("/orders/active"),
  get: (id: string) => getData<OrderDetail>(`/orders/${id}`),
  quote: (payload: QuotePayload, signal?: AbortSignal) =>
    postData<OrderQuote>("/orders/quote", payload, { signal }),
  create: (payload: CreateOrderPayload) => postData<OrderDetail>("/orders", payload),
  update: (id: string, body: OrderHeaderInput) => patchData<OrderDetail>(`/orders/${id}`, body),
  addItems: (id: string, items: OrderItemInput[]) =>
    postData<OrderDetail>(`/orders/${id}/items`, { items }),
  updateItem: (id: string, itemId: string, body: Omit<OrderItemInput, "productId">) =>
    patchData<OrderDetail>(`/orders/${id}/items/${itemId}`, body),
  removeItem: (id: string, itemId: string) =>
    deleteData<OrderDetail>(`/orders/${id}/items/${itemId}`),
  setDiscount: (id: string, discount: DiscountInput | null) =>
    putData<OrderDetail>(`/orders/${id}/discount`, { discount }),
  hold: (id: string) => postData<OrderDetail>(`/orders/${id}/hold`),
  resume: (id: string) => postData<OrderDetail>(`/orders/${id}/resume`),
  complete: (id: string) => postData<OrderDetail>(`/orders/${id}/complete`),
  cancel: (id: string, reason: string) => postData<OrderDetail>(`/orders/${id}/cancel`, { reason }),
  transferTable: (id: string, tableId: string) =>
    postData<OrderDetail>(`/orders/${id}/transfer-table`, { tableId }),
  merge: (id: string, sourceOrderId: string) =>
    postData<OrderDetail>(`/orders/${id}/merge`, { sourceOrderId }),
  moveItems: (id: string, targetOrderId: string, items: { itemId: string; quantity: number }[]) =>
    postData<OrderDetail>(`/orders/${id}/move-items`, { targetOrderId, items }),
  receipt: (id: string) => getData<OrderReceipt>(`/orders/${id}/receipt`),
  recordPrint: (id: string) => postData<{ printCount: number }>(`/orders/${id}/receipt-prints`),
};
