import { getData, getPage, patchData, postData } from "@/lib/http";
import type {
  Floor,
  FloorPayload,
  RestaurantTable,
  TablePayload,
  TableQueryParams,
} from "../types/table.types";

export const tableKeys = {
  all: ["tables"] as const,
  lists: () => [...tableKeys.all, "list"] as const,
  list: (queryParams: TableQueryParams) => [...tableKeys.lists(), queryParams] as const,
  floor: () => [...tableKeys.all, "floor"] as const,
  sections: () => [...tableKeys.all, "sections"] as const,
};

export const tableApi = {
  list: (queryParams: TableQueryParams, signal?: AbortSignal) =>
    getPage<RestaurantTable>("/tables", queryParams, { signal }),
  floor: () => getData<RestaurantTable[]>("/tables/floor"),
  sections: () => getData<string[]>("/tables/sections"),
  create: (body: TablePayload) => postData<RestaurantTable>("/tables", body),
  update: (tableId: string, body: Partial<TablePayload>) =>
    patchData<RestaurantTable>(`/tables/${tableId}`, body),
};

export const floorKeys = {
  all: ["floors"] as const,
};

export const floorApi = {
  list: (signal?: AbortSignal) => getData<Floor[]>("/floors", { signal }),
  create: (body: FloorPayload) => postData<Floor>("/floors", body),
  update: (floorId: string, body: Partial<FloorPayload>) => patchData<Floor>(`/floors/${floorId}`, body),
};
