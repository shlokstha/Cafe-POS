import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { paymentApi, paymentKeys, shiftApi, shiftKeys } from "../api/payment-api";
import type {
  PaymentQueryParams,
  RecordPaymentPayload,
  RefundPayload,
  RefundQueryParams,
  ShiftQueryParams,
} from "../types/payment.types";

/** Money movements change orders, tables, shifts and reports — refresh all of them. */
export function useInvalidateMoney() {
  const queryClient = useQueryClient();
  return () => {
    void queryClient.invalidateQueries({ queryKey: paymentKeys.all });
    void queryClient.invalidateQueries({ queryKey: shiftKeys.all });
    void queryClient.invalidateQueries({ queryKey: ["orders"] });
    void queryClient.invalidateQueries({ queryKey: ["tables"] });
    void queryClient.invalidateQueries({ queryKey: ["reports"] });
  };
}

export function usePayments(paymentQueryParams: PaymentQueryParams, enabled = true) {
  return useQuery({
    queryKey: paymentKeys.list(paymentQueryParams),
    queryFn: ({ signal }) => paymentApi.list(paymentQueryParams, signal),
    enabled,
    placeholderData: keepPreviousData,
  });
}

export function useRefunds(refundQueryParams: RefundQueryParams, enabled = true) {
  return useQuery({
    queryKey: paymentKeys.refunds(refundQueryParams),
    queryFn: ({ signal }) => paymentApi.refunds(refundQueryParams, signal),
    enabled,
    placeholderData: keepPreviousData,
  });
}

export function useRecordPayment<TOrder>() {
  const invalidateMoneyQueries = useInvalidateMoney();
  return useMutation({
    mutationFn: ({ orderId, body }: { orderId: string; body: RecordPaymentPayload }) =>
      paymentApi.record<TOrder>(orderId, body),
    meta: { skipErrorToast: true },
    onSuccess: () => invalidateMoneyQueries(),
  });
}

export function useRefundPayment<TOrder>() {
  const invalidateMoneyQueries = useInvalidateMoney();
  return useMutation({
    mutationFn: ({ paymentId, body }: { paymentId: string; body: RefundPayload }) =>
      paymentApi.refund<TOrder>(paymentId, body),
    meta: { skipErrorToast: true },
    onSuccess: () => {
      toast.success("Refund recorded");
      invalidateMoneyQueries();
    },
  });
}

export function useCurrentShift(enabled = true) {
  return useQuery({ queryKey: shiftKeys.current(), queryFn: shiftApi.current, enabled });
}

export function useShifts(shiftQueryParams: ShiftQueryParams) {
  return useQuery({
    queryKey: shiftKeys.list(shiftQueryParams),
    queryFn: ({ signal }) => shiftApi.list(shiftQueryParams, signal),
    placeholderData: keepPreviousData,
  });
}

export function useShiftSummary(id: string | null) {
  return useQuery({
    queryKey: shiftKeys.detail(id ?? ""),
    queryFn: () => shiftApi.summary(id!),
    enabled: Boolean(id),
  });
}

export function useOpenShift() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: shiftApi.open,
    meta: { skipErrorToast: true },
    onSuccess: (summary) => {
      toast.success("Shift opened");
      queryClient.setQueryData(shiftKeys.current(), summary);
      void queryClient.invalidateQueries({ queryKey: shiftKeys.lists() });
    },
  });
}

export function useCloseShift() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      closingCash,
      notes,
    }: {
      id: string;
      closingCash: string;
      notes?: string | null;
    }) => shiftApi.close(id, { closingCash, notes }),
    meta: { skipErrorToast: true },
    onSuccess: (summary) => {
      toast.success("Shift closed");
      queryClient.setQueryData(shiftKeys.current(), null);
      queryClient.setQueryData(shiftKeys.detail(summary.shift.id), summary);
      void queryClient.invalidateQueries({ queryKey: shiftKeys.lists() });
    },
  });
}
