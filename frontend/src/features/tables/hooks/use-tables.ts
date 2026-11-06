import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { tableApi, tableKeys } from "../api/table-api";
import type { TablePayload, TableQueryParams } from "../types/table.types";

export function useTables(params: TableQueryParams) {
  return useQuery({
    queryKey: tableKeys.list(params),
    queryFn: ({ signal }) => tableApi.list(params, signal),
    placeholderData: keepPreviousData,
  });
}

/** Live floor occupancy; polled so terminals see each other's changes. */
export function useFloor(options: { poll?: boolean } = {}) {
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

export function useSaveTable() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, body }: { id?: string; body: TablePayload }) =>
      id ? tableApi.update(id, body) : tableApi.create(body),
    meta: { skipErrorToast: true },
    onSuccess: (t, { id }) => {
      toast.success(id ? `Table ${t.name} updated` : `Table ${t.name} created`);
      void qc.invalidateQueries({ queryKey: tableKeys.all });
    },
  });
}

export function useToggleTableActive() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) =>
      tableApi.update(id, { isActive }),
    onSuccess: (t) => {
      toast.success(`Table ${t.name} ${t.isActive ? "activated" : "deactivated"}`);
      void qc.invalidateQueries({ queryKey: tableKeys.all });
    },
  });
}
