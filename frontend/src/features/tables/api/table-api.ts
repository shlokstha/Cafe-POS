import { getData, getPage, patchData, postData } from "@/lib/http";
import type { RestaurantTable, TablePayload, TableQueryParams } from "../types/table.types";

export const tableKeys = {
  all: ["tables"] as const,
  lists: () => [...tableKeys.all, "list"] as const,
  list: (params: TableQueryParams) => [...tableKeys.lists(), params] as const,
  floor: () => [...tableKeys.all, "floor"] as const,
  sections: () => [...tableKeys.all, "sections"] as const,
};

export const tableApi = {
  list: (params: TableQueryParams, signal?: AbortSignal) =>
    getPage<RestaurantTable>("/tables", params, { signal }),
  floor: () => getData<RestaurantTable[]>("/tables/floor"),
  sections: () => getData<string[]>("/tables/sections"),
  create: (body: TablePayload) => postData<RestaurantTable>("/tables", body),
  update: (id: string, body: Partial<TablePayload>) =>
    patchData<RestaurantTable>(`/tables/${id}`, body),
};
