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

export function useOrders(queryParams: OrderQueryParams) {
  return useQuery({
    queryKey: orderKeys.list(queryParams),
    queryFn: ({ signal }) => orderApi.list(queryParams, signal),
    placeholderData: keepPreviousData,
  });
}

export function useDiscountOrders(queryParams: OrderQueryParams) {
  return useQuery({
    queryKey: orderKeys.discounts(queryParams),
    queryFn: ({ signal }) => orderApi.discounts(queryParams, signal),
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

export function useOrder(orderId: string | null | undefined) {
  return useQuery({
    queryKey: orderKeys.detail(orderId ?? ""),
    queryFn: () => orderApi.get(orderId!),
    enabled: Boolean(orderId),
  });
}

/**
 * Server-calculated totals for an unsaved cart. Debounced, and previous totals stay
 * visible while a new quote loads, so the POS never computes prices itself.
 */
export function useOrderQuote(payload: QuotePayload | null) {
  const debouncedQuotePayload = useDebouncedValue(payload, 250);
  return useQuery({
    queryKey: orderKeys.quote(debouncedQuotePayload ?? { type: "TAKEAWAY", items: [] }),
    queryFn: ({ signal }) => orderApi.quote(debouncedQuotePayload!, signal),
    enabled: Boolean(debouncedQuotePayload && debouncedQuotePayload.items.length),
    placeholderData: keepPreviousData,
    staleTime: 30_000,
    retry: false,
  });
}

export function useOrderReceipt(orderId: string | null) {
  return useQuery({
    queryKey: orderKeys.receipt(orderId ?? ""),
    queryFn: () => orderApi.receipt(orderId!),
    enabled: Boolean(orderId),
    staleTime: 0,
  });
}

/** After any order change: store the fresh detail and refresh lists, floor and the active-order rail. */
function useOrderCacheSync() {
  const queryClient = useQueryClient();
  return (order: OrderDetail) => {
    queryClient.setQueryData(orderKeys.detail(order.id), order);
    void queryClient.invalidateQueries({ queryKey: orderKeys.lists() });
    void queryClient.invalidateQueries({ queryKey: orderKeys.active() });
    void queryClient.invalidateQueries({ queryKey: ["tables"] });
    void queryClient.invalidateQueries({ queryKey: ["reports"] });
  };
}

export function useCreateOrder() {
  const syncOrderCache = useOrderCacheSync();
  return useMutation({
    retry: false,
    networkMode: "always",
    mutationFn: (payload: CreateOrderPayload) => {
      if (!navigator.onLine) throw new Error("You are offline. Reconnect before saving an order.");
      return orderApi.create(payload);
    },
    onSuccess: syncOrderCache,
  });
}

/**
 * Generic order mutation: `fn` calls one of the order endpoints and returns the updated order.
 * Keeps every action (hold, resume, items, discount…) consistent in how caches update.
 */
export function useOrderMutation<TMutationVariables>(
  mutateOrder: (mutationVariables: TMutationVariables) => Promise<OrderDetail>,
  options: { silent?: boolean } = {},
) {
  const syncOrderCache = useOrderCacheSync();
  return useMutation({
    mutationFn: mutateOrder,
    meta: options.silent ? { skipErrorToast: true } : undefined,
    onSuccess: syncOrderCache,
  });
}

/** A fresh explicit click sends only server-owned, unreserved item quantities. */
export function usePrintKitchenOrder() {
  const syncOrderCache = useOrderCacheSync();
  const queryClient = useQueryClient();
  return useMutation({
    retry: false,
    networkMode: "always",
    meta: { skipErrorToast: true },
    mutationFn: ({ orderId, printerId }: { orderId: string; printerId?: string }) => {
      if (!navigator.onLine) throw new Error("You are offline. Reconnect before sending.");
      return orderApi.printKitchenOrder(orderId, printerId ? { printerId } : {});
    },
    onSuccess: async (result) => {
      await queryClient.cancelQueries({ queryKey: orderKeys.detail(result.order.id) });
      syncOrderCache(result.order);
    },
    // Recovery is GET-only: never replay a POST to discover whether a kitchen order was reserved.
    onError: (_error, { orderId }) =>
      queryClient.invalidateQueries({ queryKey: orderKeys.detail(orderId) }),
  });
}

export function useRecordPrint() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: orderApi.recordPrint,
    onSuccess: (_printResult, orderId) =>
      void queryClient.invalidateQueries({ queryKey: orderKeys.detail(orderId) }),
  });
}

export { orderApi };
