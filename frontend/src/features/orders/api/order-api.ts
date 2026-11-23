import { apiClient } from "@/lib/api-client";
import {
  cleanParams,
  deleteData,
  getData,
  getPage,
  patchData,
  postData,
  putData,
} from "@/lib/http";
import type { ApiResponse, OrderType, PaginationMeta } from "@/types/api";
import type {
  CatalogProduct,
  CreateOrderPayload,
  DiscountInput,
  DiscountOrder,
  DiscountListResult,
  OrderDetail,
  OrderHeaderInput,
  OrderItemInput,
  OrderListItem,
  OrderQueryParams,
  OrderQuote,
  OrderReceipt,
  KitchenPrintResult,
  QuotePayload,
} from "../types/order.types";

export const orderKeys = {
  all: ["orders"] as const,
  lists: () => [...orderKeys.all, "list"] as const,
  discounts: (queryParams: OrderQueryParams) =>
    [...orderKeys.lists(), "discounts", queryParams] as const,
  list: (queryParams: OrderQueryParams) => [...orderKeys.lists(), queryParams] as const,
  active: () => [...orderKeys.all, "active"] as const,
  details: () => [...orderKeys.all, "detail"] as const,
  detail: (orderId: string) => [...orderKeys.details(), orderId] as const,
  receipt: (orderId: string) => [...orderKeys.all, "receipt", orderId] as const,
  quote: (payload: QuotePayload) => [...orderKeys.all, "quote", payload] as const,
};

/** The POS catalog lives under the products key so menu edits refresh it. */
export const catalogKeys = {
  all: ["products", "catalog"] as const,
  byType: (orderType: OrderType) => [...catalogKeys.all, orderType] as const,
};

export const orderApi = {
  async discounts(
    queryParams: OrderQueryParams,
    signal?: AbortSignal,
  ): Promise<DiscountListResult> {
    const response = await apiClient.get<
      ApiResponse<DiscountOrder[]> & { meta: PaginationMeta; totalAmount: string }
    >("/orders/discounts", { params: cleanParams(queryParams), signal });
    return {
      items: response.data.data,
      meta: response.data.meta,
      totalAmount: response.data.totalAmount,
    };
  },
  catalog: (orderType: OrderType) =>
    getData<CatalogProduct[]>("/products/catalog", { params: { orderType } }),
  list: (queryParams: OrderQueryParams, signal?: AbortSignal) =>
    getPage<OrderListItem>("/orders", queryParams, { signal }),
  active: () => getData<OrderListItem[]>("/orders/active"),
  get: (orderId: string) => getData<OrderDetail>(`/orders/${orderId}`),
  quote: (payload: QuotePayload, signal?: AbortSignal) =>
    postData<OrderQuote>("/orders/quote", payload, { signal }),
  create: (payload: CreateOrderPayload) => postData<OrderDetail>("/orders", payload),
  update: (orderId: string, headerInput: OrderHeaderInput) =>
    patchData<OrderDetail>(`/orders/${orderId}`, headerInput),
  addItems: (orderId: string, items: OrderItemInput[]) =>
    postData<OrderDetail>(`/orders/${orderId}/items`, { items }),
  updateItem: (orderId: string, itemId: string, itemInput: Omit<OrderItemInput, "productId">) =>
    patchData<OrderDetail>(`/orders/${orderId}/items/${itemId}`, itemInput),
  removeItem: (orderId: string, itemId: string) =>
    deleteData<OrderDetail>(`/orders/${orderId}/items/${itemId}`),
  setDiscount: (orderId: string, discount: DiscountInput | null) =>
    putData<OrderDetail>(`/orders/${orderId}/discount`, { discount }),
  hold: (orderId: string) => postData<OrderDetail>(`/orders/${orderId}/hold`),
  resume: (orderId: string) => postData<OrderDetail>(`/orders/${orderId}/resume`),
  complete: (orderId: string) => postData<OrderDetail>(`/orders/${orderId}/complete`),
  cancel: (orderId: string, reason: string) =>
    postData<OrderDetail>(`/orders/${orderId}/cancel`, { reason }),
  transferTable: (orderId: string, tableId: string) =>
    postData<OrderDetail>(`/orders/${orderId}/transfer-table`, { tableId }),
  merge: (orderId: string, sourceOrderId: string) =>
    postData<OrderDetail>(`/orders/${orderId}/merge`, { sourceOrderId }),
  moveItems: (
    orderId: string,
    targetOrderId: string,
    items: { itemId: string; quantity: number }[],
  ) => postData<OrderDetail>(`/orders/${orderId}/move-items`, { targetOrderId, items }),
  printKitchenOrder: (
    orderId: string,
    payload: { printerId?: string } = {},
  ) => postData<KitchenPrintResult>(`/orders/${orderId}/kitchen-print`, payload),
  receipt: (orderId: string) => getData<OrderReceipt>(`/orders/${orderId}/receipt`),
  recordPrint: (orderId: string) =>
    postData<{ printCount: number }>(`/orders/${orderId}/receipt-prints`),
};
