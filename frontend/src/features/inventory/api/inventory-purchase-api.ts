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
  list: (params: InventoryPurchaseQueryParams) =>
    [...inventoryPurchaseKeys.all, "list", params] as const,
};

export const inventoryPurchaseApi = {
  async list(
    params: InventoryPurchaseQueryParams,
    signal?: AbortSignal,
  ): Promise<InventoryPurchaseListResult> {
    const res = await apiClient.get<
      ApiResponse<InventoryPurchase[]> & {
        meta: PaginationMeta;
        totalCost: string;
        allTimeTotalCost: string;
      }
    >("/inventory-purchases", { params: cleanParams(params), signal });
    return {
      items: res.data.data,
      meta: res.data.meta,
      totalCost: res.data.totalCost,
      allTimeTotalCost: res.data.allTimeTotalCost,
    };
  },
  create: (body: InventoryPurchasePayload) =>
    postData<InventoryPurchase>("/inventory-purchases", body),
  update: (id: string, body: Partial<InventoryPurchasePayload>) =>
    patchData<InventoryPurchase>(`/inventory-purchases/${id}`, body),
  remove: (id: string) => deleteData<null>(`/inventory-purchases/${id}`),
};
