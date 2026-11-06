import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { customerApi, customerKeys } from "../api/customer-api";
import type { CustomerPayload, CustomerQueryParams } from "../types/customer.types";

export function useCustomers(params: CustomerQueryParams) {
  return useQuery({
    queryKey: customerKeys.list(params),
    queryFn: ({ signal }) => customerApi.list(params, signal),
    placeholderData: keepPreviousData,
  });
}

/** Quick lookup for pickers (POS). Debounced; runs from 2 characters. */
export function useCustomerSearch(q: string) {
  const term = useDebouncedValue(q.trim(), 250);
  return useQuery({
    queryKey: customerKeys.search(term),
    queryFn: ({ signal }) => customerApi.search(term, signal),
    enabled: term.length >= 2,
    placeholderData: keepPreviousData,
  });
}

export function useCustomer(id: string | undefined) {
  return useQuery({
    queryKey: customerKeys.detail(id ?? ""),
    queryFn: () => customerApi.get(id!),
    enabled: Boolean(id),
  });
}

export function useCustomerOrders(id: string | undefined, params: { page: number; limit: number }) {
  return useQuery({
    queryKey: customerKeys.orders(id ?? "", params),
    queryFn: ({ signal }) => customerApi.orders(id!, params, signal),
    enabled: Boolean(id),
    placeholderData: keepPreviousData,
  });
}

export function useCreateCustomer() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: CustomerPayload) => customerApi.create(body),
    meta: { skipErrorToast: true },
    onSuccess: (c) => {
      toast.success(`Customer "${c.name}" added`);
      void qc.invalidateQueries({ queryKey: customerKeys.all });
    },
  });
}

export function useUpdateCustomer() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, body }: { id: string; body: Partial<CustomerPayload> }) =>
      customerApi.update(id, body),
    meta: { skipErrorToast: true },
    onSuccess: (c) => {
      toast.success(`Customer "${c.name}" updated`);
      void qc.invalidateQueries({ queryKey: customerKeys.all });
    },
  });
}
