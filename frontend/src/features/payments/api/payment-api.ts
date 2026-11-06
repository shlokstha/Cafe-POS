import { apiClient } from "@/lib/api-client";
import { cleanParams, getData, getPage, postData } from "@/lib/http";
import type { ApiResponse, PaginationMeta } from "@/types/api";
import type {
  Payment,
  PaymentListResult,
  PaymentQueryParams,
  RecordPaymentPayload,
  RefundPayload,
  Shift,
  ShiftQueryParams,
  ShiftSummary,
} from "../types/payment.types";

export const paymentKeys = {
  all: ["payments"] as const,
  lists: () => [...paymentKeys.all, "list"] as const,
  list: (params: PaymentQueryParams) => [...paymentKeys.lists(), params] as const,
  forOrder: (orderId: string) => [...paymentKeys.all, "order", orderId] as const,
};

export const shiftKeys = {
  all: ["shifts"] as const,
  current: () => [...shiftKeys.all, "current"] as const,
  lists: () => [...shiftKeys.all, "list"] as const,
  list: (params: ShiftQueryParams) => [...shiftKeys.lists(), params] as const,
  detail: (id: string) => [...shiftKeys.all, "detail", id] as const,
};

export const paymentApi = {
  async list(params: PaymentQueryParams, signal?: AbortSignal): Promise<PaymentListResult> {
    const res = await apiClient.get<
      ApiResponse<Payment[]> & { meta: PaginationMeta; totals: PaymentListResult["totals"] }
    >("/payments", { params: cleanParams(params), signal });
    return { items: res.data.data, meta: res.data.meta, totals: res.data.totals };
  },
  forOrder: (orderId: string) => getData<Payment[]>(`/orders/${orderId}/payments`),
  /** Returns the updated order detail. */
  record: <TOrder>(orderId: string, body: RecordPaymentPayload) =>
    postData<TOrder>(`/orders/${orderId}/payments`, body),
  refund: <TOrder>(paymentId: string, body: RefundPayload) =>
    postData<TOrder>(`/payments/${paymentId}/refunds`, body),
};

export const shiftApi = {
  current: () => getData<ShiftSummary | null>("/shifts/current"),
  list: (params: ShiftQueryParams, signal?: AbortSignal) =>
    getPage<Shift>("/shifts", params, { signal }),
  summary: (id: string) => getData<ShiftSummary>(`/shifts/${id}`),
  open: (body: { openingCash: string; notes?: string | null }) =>
    postData<ShiftSummary>("/shifts/open", body),
  close: (id: string, body: { closingCash: string; notes?: string | null }) =>
    postData<ShiftSummary>(`/shifts/${id}/close`, body),
};
