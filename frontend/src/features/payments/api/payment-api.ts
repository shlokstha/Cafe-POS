import { apiClient } from "@/lib/api-client";
import { cleanParams, getData, getPage, postData } from "@/lib/http";
import type { ApiResponse, PaginationMeta } from "@/types/api";
import type {
  Payment,
  PaymentListResult,
  PaymentQueryParams,
  RecordPaymentPayload,
  RefundPayload,
  RefundListResult,
  RefundQueryParams,
  RefundRecord,
  Shift,
  ShiftQueryParams,
  ShiftSummary,
} from "../types/payment.types";

export const paymentKeys = {
  all: ["payments"] as const,
  lists: () => [...paymentKeys.all, "list"] as const,
  list: (paymentQueryParams: PaymentQueryParams) => [...paymentKeys.lists(), paymentQueryParams] as const,
  forOrder: (orderId: string) => [...paymentKeys.all, "order", orderId] as const,
  refunds: (refundQueryParams: RefundQueryParams) =>
    [...paymentKeys.all, "refunds", refundQueryParams] as const,
};

export const shiftKeys = {
  all: ["shifts"] as const,
  current: () => [...shiftKeys.all, "current"] as const,
  lists: () => [...shiftKeys.all, "list"] as const,
  list: (shiftQueryParams: ShiftQueryParams) => [...shiftKeys.lists(), shiftQueryParams] as const,
  detail: (id: string) => [...shiftKeys.all, "detail", id] as const,
};

export const paymentApi = {
  async refunds(refundQueryParams: RefundQueryParams, signal?: AbortSignal): Promise<RefundListResult> {
    const refundsResponse = await apiClient.get<
      ApiResponse<RefundRecord[]> & { meta: PaginationMeta; totalAmount: string }
    >("/payments/refunds", { params: cleanParams(refundQueryParams), signal });
    return {
      items: refundsResponse.data.data,
      meta: refundsResponse.data.meta,
      totalAmount: refundsResponse.data.totalAmount,
    };
  },
  async list(paymentQueryParams: PaymentQueryParams, signal?: AbortSignal): Promise<PaymentListResult> {
    const paymentsResponse = await apiClient.get<
      ApiResponse<Payment[]> & { meta: PaginationMeta; totals: PaymentListResult["totals"] }
    >("/payments", { params: cleanParams(paymentQueryParams), signal });
    return { items: paymentsResponse.data.data, meta: paymentsResponse.data.meta, totals: paymentsResponse.data.totals };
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
  list: (shiftQueryParams: ShiftQueryParams, signal?: AbortSignal) =>
    getPage<Shift>("/shifts", shiftQueryParams, { signal }),
  summary: (id: string) => getData<ShiftSummary>(`/shifts/${id}`),
  open: (body: { openingCash: string; notes?: string | null }) =>
    postData<ShiftSummary>("/shifts/open", body),
  close: (id: string, body: { closingCash: string; notes?: string | null }) =>
    postData<ShiftSummary>(`/shifts/${id}/close`, body),
};
