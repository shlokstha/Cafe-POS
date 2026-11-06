import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import type { OrderType } from "@/types/api";
import { catalogKeys, orderApi, orderKeys } from "../api/order-api";
import type {
  CreateOrderPayload,
  OrderDetail,
  OrderQueryParams,
  QuotePayload,
} from "../types/order.types";

export function useCatalog(orderType: OrderType) {
  return useQuery({
    queryKey: catalogKeys.byType(orderType),
    queryFn: () => orderApi.catalog(orderType),
    staleTime: 60_000,
  });
}

export function useOrders(params: OrderQueryParams) {
  return useQuery({
    queryKey: orderKeys.list(params),
    queryFn: ({ signal }) => orderApi.list(params, signal),
    placeholderData: keepPreviousData,
  });
}

export function useActiveOrders() {
  return useQuery({
    queryKey: orderKeys.active(),
    queryFn: orderApi.active,
    refetchInterval: 20_000,
    staleTime: 5_000,
  });
}

export function useOrder(id: string | null | undefined) {
  return useQuery({
    queryKey: orderKeys.detail(id ?? ""),
    queryFn: () => orderApi.get(id!),
    enabled: Boolean(id),
  });
}

/**
 * Server-calculated totals for an unsaved cart. Debounced, and previous totals stay
 * visible while a new quote loads, so the POS never computes prices itself.
 */
export function useOrderQuote(payload: QuotePayload | null) {
  const debounced = useDebouncedValue(payload, 250);
  return useQuery({
    queryKey: orderKeys.quote(debounced ?? { type: "TAKEAWAY", items: [] }),
    queryFn: ({ signal }) => orderApi.quote(debounced!, signal),
    enabled: Boolean(debounced && debounced.items.length),
    placeholderData: keepPreviousData,
    staleTime: 30_000,
    retry: false,
  });
}

export function useOrderReceipt(id: string | null) {
  return useQuery({
    queryKey: orderKeys.receipt(id ?? ""),
    queryFn: () => orderApi.receipt(id!),
    enabled: Boolean(id),
    staleTime: 0,
  });
}

/** After any order change: store the fresh detail and refresh lists, floor and the active-order rail. */
function useOrderCacheSync() {
  const qc = useQueryClient();
  return (order: OrderDetail) => {
    qc.setQueryData(orderKeys.detail(order.id), order);
    void qc.invalidateQueries({ queryKey: orderKeys.lists() });
    void qc.invalidateQueries({ queryKey: orderKeys.active() });
    void qc.invalidateQueries({ queryKey: ["tables"] });
    void qc.invalidateQueries({ queryKey: ["reports"] });
  };
}

export function useCreateOrder() {
  const sync = useOrderCacheSync();
  return useMutation({
    mutationFn: (payload: CreateOrderPayload) => orderApi.create(payload),
    onSuccess: sync,
  });
}

/**
 * Generic order mutation: `fn` calls one of the order endpoints and returns the updated order.
 * Keeps every action (hold, resume, items, discount…) consistent in how caches update.
 */
export function useOrderMutation<TVars>(
  fn: (vars: TVars) => Promise<OrderDetail>,
  options: { silent?: boolean } = {},
) {
  const sync = useOrderCacheSync();
  return useMutation({
    mutationFn: fn,
    meta: options.silent ? { skipErrorToast: true } : undefined,
    onSuccess: sync,
  });
}

export function useRecordPrint() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: orderApi.recordPrint,
    onSuccess: (_r, id) => void qc.invalidateQueries({ queryKey: orderKeys.detail(id) }),
  });
}

export { orderApi };
