import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { customerApi, customerKeys } from "../api/customer-api";
import type { CustomerPayload, CustomerQueryParams } from "../types/customer.types";

export function useCustomers(customerQueryParams: CustomerQueryParams) {
  return useQuery({
    queryKey: customerKeys.list(customerQueryParams),
    queryFn: ({ signal }) => customerApi.list(customerQueryParams, signal),
    placeholderData: keepPreviousData,
  });
}

/** Quick lookup for pickers (POS). Debounced; runs from 2 characters. */
export function useCustomerSearch(searchTerm: string) {
  const term = useDebouncedValue(searchTerm.trim(), 250);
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

export function useCustomerOrders(id: string | undefined, customerQueryParams: { page: number; limit: number }) {
  return useQuery({
    queryKey: customerKeys.orders(id ?? "", customerQueryParams),
    queryFn: ({ signal }) => customerApi.orders(id!, customerQueryParams, signal),
    enabled: Boolean(id),
    placeholderData: keepPreviousData,
  });
}

export function useCreateCustomer() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: CustomerPayload) => customerApi.create(body),
    meta: { skipErrorToast: true },
    onSuccess: (customer) => {
      toast.success(`Customer "${customer.name}" added`);
      void queryClient.invalidateQueries({ queryKey: customerKeys.all });
    },
  });
}

export function useUpdateCustomer() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, body }: { id: string; body: Partial<CustomerPayload> }) =>
      customerApi.update(id, body),
    meta: { skipErrorToast: true },
    onSuccess: (customer) => {
      toast.success(`Customer "${customer.name}" updated`);
      void queryClient.invalidateQueries({ queryKey: customerKeys.all });
    },
  });
}
