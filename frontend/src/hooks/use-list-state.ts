import { useMemo, useState } from "react";
import type { SortingState } from "@tanstack/react-table";
import type { SortOrder } from "@/types/api";
import { useDebouncedValue } from "./use-debounced-value";

interface ListStateOptions<F> {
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
  options: ListStateOptions<F>,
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
    const primarySort = sorting[0];
    return {
      page,
      limit,
      search: debouncedSearch || undefined,
      sortBy: primarySort?.id ?? options.sortBy,
      sortOrder: (primarySort ? (primarySort.desc ? "desc" : "asc") : (options.sortOrder ?? "asc")) as SortOrder,
      ...filters,
    };
  }, [page, limit, debouncedSearch, sorting, filters, options.sortBy, options.sortOrder]);

  return {
    params,
    page,
    setPage,
    limit,
    setLimit: (pageSize: number) => {
      setLimitState(pageSize);
      setPage(1);
    },
    sorting,
    setSorting: (nextSorting: SortingState) => {
      setSortingState(nextSorting);
      setPage(1);
    },
    search,
    setSearch: (searchTerm: string) => {
      setSearchState(searchTerm);
      setPage(1);
    },
    filters,
    setFilter: <K extends keyof F>(key: K, value: F[K]) => {
      setFilters((previousFilters) => ({ ...previousFilters, [key]: value }));
      setPage(1);
    },
  };
}

export type ListState = ReturnType<typeof useListState>;
