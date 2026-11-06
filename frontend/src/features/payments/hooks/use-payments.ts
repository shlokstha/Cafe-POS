import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { paymentApi, paymentKeys, shiftApi, shiftKeys } from "../api/payment-api";
import type {
  PaymentQueryParams,
  RecordPaymentPayload,
  RefundPayload,
  ShiftQueryParams,
} from "../types/payment.types";

/** Money movements change orders, tables, shifts and reports — refresh all of them. */
export function useInvalidateMoney() {
  const qc = useQueryClient();
  return () => {
    void qc.invalidateQueries({ queryKey: paymentKeys.all });
    void qc.invalidateQueries({ queryKey: shiftKeys.all });
    void qc.invalidateQueries({ queryKey: ["orders"] });
    void qc.invalidateQueries({ queryKey: ["tables"] });
    void qc.invalidateQueries({ queryKey: ["reports"] });
  };
}

export function usePayments(params: PaymentQueryParams) {
  return useQuery({
    queryKey: paymentKeys.list(params),
    queryFn: ({ signal }) => paymentApi.list(params, signal),
    placeholderData: keepPreviousData,
  });
}

export function useRecordPayment<TOrder>() {
  const invalidate = useInvalidateMoney();
  return useMutation({
    mutationFn: ({ orderId, body }: { orderId: string; body: RecordPaymentPayload }) =>
      paymentApi.record<TOrder>(orderId, body),
    meta: { skipErrorToast: true },
    onSuccess: () => invalidate(),
  });
}

export function useRefundPayment<TOrder>() {
  const invalidate = useInvalidateMoney();
  return useMutation({
    mutationFn: ({ paymentId, body }: { paymentId: string; body: RefundPayload }) =>
      paymentApi.refund<TOrder>(paymentId, body),
    meta: { skipErrorToast: true },
    onSuccess: () => {
      toast.success("Refund recorded");
      invalidate();
    },
  });
}

export function useCurrentShift(enabled = true) {
  return useQuery({ queryKey: shiftKeys.current(), queryFn: shiftApi.current, enabled });
}

export function useShifts(params: ShiftQueryParams) {
  return useQuery({
    queryKey: shiftKeys.list(params),
    queryFn: ({ signal }) => shiftApi.list(params, signal),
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
  const qc = useQueryClient();
  return useMutation({
    mutationFn: shiftApi.open,
    meta: { skipErrorToast: true },
    onSuccess: (summary) => {
      toast.success("Shift opened");
      qc.setQueryData(shiftKeys.current(), summary);
      void qc.invalidateQueries({ queryKey: shiftKeys.lists() });
    },
  });
}

export function useCloseShift() {
  const qc = useQueryClient();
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
      qc.setQueryData(shiftKeys.current(), null);
      qc.setQueryData(shiftKeys.detail(summary.shift.id), summary);
      void qc.invalidateQueries({ queryKey: shiftKeys.lists() });
    },
  });
}
