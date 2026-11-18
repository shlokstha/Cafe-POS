import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { inventoryPurchaseApi, inventoryPurchaseKeys } from "../api/inventory-purchase-api";
import type {
  InventoryPurchasePayload,
  InventoryPurchaseQueryParams,
} from "../types/inventory-purchase.types";

function useInvalidateInventoryPurchases() {
  const qc = useQueryClient();
  return () => {
    void qc.invalidateQueries({ queryKey: inventoryPurchaseKeys.all });
    // Dashboard keys are also under the reports prefix.
    void qc.invalidateQueries({ queryKey: ["reports"] });
  };
}

export function useInventoryPurchases(params: InventoryPurchaseQueryParams) {
  return useQuery({
    queryKey: inventoryPurchaseKeys.list(params),
    queryFn: ({ signal }) => inventoryPurchaseApi.list(params, signal),
    placeholderData: keepPreviousData,
  });
}

export function useCreateInventoryPurchase() {
  const invalidate = useInvalidateInventoryPurchases();
  return useMutation({
    mutationFn: (body: InventoryPurchasePayload) => inventoryPurchaseApi.create(body),
    meta: { skipErrorToast: true },
    onSuccess: () => {
      toast.success("Purchase recorded");
      invalidate();
    },
  });
}

export function useUpdateInventoryPurchase() {
  const invalidate = useInvalidateInventoryPurchases();
  return useMutation({
    mutationFn: ({ id, body }: { id: string; body: Partial<InventoryPurchasePayload> }) =>
      inventoryPurchaseApi.update(id, body),
    meta: { skipErrorToast: true },
    onSuccess: () => {
      toast.success("Purchase updated");
      invalidate();
    },
  });
}

export function useDeleteInventoryPurchase() {
  const invalidate = useInvalidateInventoryPurchases();
  return useMutation({
    mutationFn: inventoryPurchaseApi.remove,
    onSuccess: () => {
      toast.success("Purchase deleted");
      invalidate();
    },
  });
}
