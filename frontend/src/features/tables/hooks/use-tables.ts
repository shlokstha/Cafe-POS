import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { floorApi, floorKeys, tableApi, tableKeys } from "../api/table-api";
import type { FloorPayload, TablePayload, TableQueryParams } from "../types/table.types";

export function useSaveFloor() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (
      payload: { id: string; body: Partial<FloorPayload> } | { id?: undefined; body: FloorPayload },
    ) =>
      payload.id !== undefined
        ? floorApi.update(payload.id, payload.body)
        : floorApi.create(payload.body),
    meta: { skipErrorToast: true },
    onSuccess: (floor, { id }) => {
      toast.success(id ? `Floor ${floor.name} updated` : `Floor ${floor.name} created`);
      void queryClient.invalidateQueries({ queryKey: floorKeys.all });
      void queryClient.invalidateQueries({ queryKey: tableKeys.all });
    },
  });
}

export function useTables(queryParams: TableQueryParams) {
  return useQuery({
    queryKey: tableKeys.list(queryParams),
    queryFn: ({ signal }) => tableApi.list(queryParams, signal),
    placeholderData: keepPreviousData,
  });
}

/** Live floor occupancy; polled so terminals see each other's changes. */
export function useTableOccupancy(options: { poll?: boolean } = {}) {
  return useQuery({
    queryKey: tableKeys.floor(),
    queryFn: tableApi.floor,
    staleTime: 5_000,
    refetchInterval: options.poll ? 15_000 : false,
  });
}

export function useTableSections() {
  return useQuery({
    queryKey: tableKeys.sections(),
    queryFn: tableApi.sections,
    staleTime: 5 * 60_000,
  });
}

export function useFloors(enabled = true) {
  return useQuery({
    queryKey: floorKeys.all,
    queryFn: ({ signal }) => floorApi.list(signal),
    enabled,
  });
}

export function useSaveTable() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, body }: { id?: string; body: TablePayload }) =>
      id ? tableApi.update(id, body) : tableApi.create(body),
    meta: { skipErrorToast: true },
    onSuccess: (table, { id }) => {
      toast.success(id ? `Table ${table.name} updated` : `Table ${table.name} created`);
      void queryClient.invalidateQueries({ queryKey: tableKeys.all });
      void queryClient.invalidateQueries({ queryKey: floorKeys.all });
    },
  });
}

export function useToggleTableActive() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) =>
      tableApi.update(id, { isActive }),
    onSuccess: (table) => {
      toast.success(`Table ${table.name} ${table.isActive ? "activated" : "deactivated"}`);
      void queryClient.invalidateQueries({ queryKey: tableKeys.all });
      void queryClient.invalidateQueries({ queryKey: floorKeys.all });
    },
  });
}
