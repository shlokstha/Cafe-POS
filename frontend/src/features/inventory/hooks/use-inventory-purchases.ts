import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { inventoryPurchaseApi, inventoryPurchaseKeys } from "../api/inventory-purchase-api";
import type {
  InventoryPurchasePayload,
  InventoryPurchaseQueryParams,
} from "../types/inventory-purchase.types";

function useInvalidateInventoryPurchases() {
  const queryClient = useQueryClient();
  return () => {
    void queryClient.invalidateQueries({ queryKey: inventoryPurchaseKeys.all });
    // Dashboard keys are also under the reports prefix.
    void queryClient.invalidateQueries({ queryKey: ["reports"] });
  };
}

export function useInventoryPurchases(inventoryPurchaseQueryParams: InventoryPurchaseQueryParams) {
  return useQuery({
    queryKey: inventoryPurchaseKeys.list(inventoryPurchaseQueryParams),
    queryFn: ({ signal }) => inventoryPurchaseApi.list(inventoryPurchaseQueryParams, signal),
    placeholderData: keepPreviousData,
  });
}

export function useCreateInventoryPurchase() {
  const invalidateInventoryPurchasesQueries = useInvalidateInventoryPurchases();
  return useMutation({
    mutationFn: (body: InventoryPurchasePayload) => inventoryPurchaseApi.create(body),
    meta: { skipErrorToast: true },
    onSuccess: () => {
      toast.success("Purchase recorded");
      invalidateInventoryPurchasesQueries();
    },
  });
}

export function useUpdateInventoryPurchase() {
  const invalidateInventoryPurchasesQueries = useInvalidateInventoryPurchases();
  return useMutation({
    mutationFn: ({ id, body }: { id: string; body: Partial<InventoryPurchasePayload> }) =>
      inventoryPurchaseApi.update(id, body),
    meta: { skipErrorToast: true },
    onSuccess: () => {
      toast.success("Purchase updated");
      invalidateInventoryPurchasesQueries();
    },
  });
}

export function useDeleteInventoryPurchase() {
  const invalidateInventoryPurchasesQueries = useInvalidateInventoryPurchases();
  return useMutation({
    mutationFn: inventoryPurchaseApi.remove,
    onSuccess: () => {
      toast.success("Purchase deleted");
      invalidateInventoryPurchasesQueries();
    },
  });
}
