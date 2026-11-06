import { useMemo, useState } from "react";
import type { SortingState } from "@tanstack/react-table";
import type { SortOrder } from "@/types/api";
import { useDebouncedValue } from "./use-debounced-value";

interface Options<F> {
  sortBy: string;
  sortOrder?: SortOrder;
  limit?: number;
  filters?: F;
}

/**
 * Server-side list state for admin tables: pagination, sorting, debounced search and filters.
 * Produces API params; changing search/filters resets to page 1.
 */
export function useListState<F extends Record<string, unknown> = Record<string, never>>(
  options: Options<F>,
) {
  const [page, setPage] = useState(1);
  const [limit, setLimitState] = useState(options.limit ?? 10);
  const [sorting, setSortingState] = useState<SortingState>([
    { id: options.sortBy, desc: (options.sortOrder ?? "asc") === "desc" },
  ]);
  const [search, setSearchState] = useState("");
  const [filters, setFilters] = useState<F>((options.filters ?? {}) as F);
  const debouncedSearch = useDebouncedValue(search.trim(), 300);

  const params = useMemo(() => {
    const sort = sorting[0];
    return {
      page,
      limit,
      search: debouncedSearch || undefined,
      sortBy: sort?.id ?? options.sortBy,
      sortOrder: (sort ? (sort.desc ? "desc" : "asc") : (options.sortOrder ?? "asc")) as SortOrder,
      ...filters,
    };
  }, [page, limit, debouncedSearch, sorting, filters, options.sortBy, options.sortOrder]);

  return {
    params,
    page,
    setPage,
    limit,
    setLimit: (l: number) => {
      setLimitState(l);
      setPage(1);
    },
    sorting,
    setSorting: (s: SortingState) => {
      setSortingState(s);
      setPage(1);
    },
    search,
    setSearch: (s: string) => {
      setSearchState(s);
      setPage(1);
    },
    filters,
    setFilter: <K extends keyof F>(key: K, value: F[K]) => {
      setFilters((f) => ({ ...f, [key]: value }));
      setPage(1);
    },
  };
}

export type ListState = ReturnType<typeof useListState>;
