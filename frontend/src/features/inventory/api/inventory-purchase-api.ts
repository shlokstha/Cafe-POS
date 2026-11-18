import { apiClient } from "@/lib/api-client";
import { cleanParams, deleteData, patchData, postData } from "@/lib/http";
import type { ApiResponse, PaginationMeta } from "@/types/api";
import type {
  InventoryPurchase,
  InventoryPurchaseListResult,
  InventoryPurchasePayload,
  InventoryPurchaseQueryParams,
} from "../types/inventory-purchase.types";

export const inventoryPurchaseKeys = {
  all: ["inventory-purchases"] as const,
  list: (inventoryPurchaseQueryParams: InventoryPurchaseQueryParams) =>
    [...inventoryPurchaseKeys.all, "list", inventoryPurchaseQueryParams] as const,
};

export const inventoryPurchaseApi = {
  async list(
    inventoryPurchaseQueryParams: InventoryPurchaseQueryParams,
    signal?: AbortSignal,
  ): Promise<InventoryPurchaseListResult> {
    const inventoryPurchasesResponse = await apiClient.get<
      ApiResponse<InventoryPurchase[]> & {
        meta: PaginationMeta;
        totalCost: string;
        allTimeTotalCost: string;
      }
    >("/inventory-purchases", { params: cleanParams(inventoryPurchaseQueryParams), signal });
    return {
      items: inventoryPurchasesResponse.data.data,
      meta: inventoryPurchasesResponse.data.meta,
      totalCost: inventoryPurchasesResponse.data.totalCost,
      allTimeTotalCost: inventoryPurchasesResponse.data.allTimeTotalCost,
    };
  },
  create: (body: InventoryPurchasePayload) =>
    postData<InventoryPurchase>("/inventory-purchases", body),
  update: (id: string, body: Partial<InventoryPurchasePayload>) =>
    patchData<InventoryPurchase>(`/inventory-purchases/${id}`, body),
  remove: (id: string) => deleteData<null>(`/inventory-purchases/${id}`),
};
