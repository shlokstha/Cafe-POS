import { useState, type ReactNode } from "react";
import {
  flexRender,
  getCoreRowModel,
  useReactTable,
  type ColumnDef,
  type RowSelectionState,
  type SortingState,
  type VisibilityState,
} from "@tanstack/react-table";
import { ArrowDown, ArrowUp, ChevronsUpDown } from "lucide-react";
import { ErrorState, EmptyState } from "@/components/feedback/states";
import { Skeleton } from "@/components/ui";
import { cn } from "@/lib/cn";
import type { AppError } from "@/lib/api-error";
import type { PaginationMeta } from "@/types/api";
import { DataTablePagination } from "./data-table-pagination";

export interface DataTableProps<T> {
  columns: ColumnDef<T, unknown>[];
  data: T[] | undefined;
  meta?: PaginationMeta;
  isLoading?: boolean;
  isFetching?: boolean;
  error?: AppError | null;
  onRetry?: () => void;
  sorting: SortingState;
  onSortingChange: (sorting: SortingState) => void;
  page: number;
  onPageChange: (page: number) => void;
  limit: number;
  onLimitChange: (limit: number) => void;
  getRowId?: (row: T) => string;
  /** Enables a selection column; selected rows are passed to bulkActions. */
  bulkActions?: (selectedRecords: T[], clear: () => void) => ReactNode;
  toolbar?: (context: { columnToggle: ReactNode }) => ReactNode;
  emptyState?: ReactNode;
  onRowClick?: (row: T) => void;
  caption?: string;
}

/**
 * Server-driven table: pagination, sorting and filtering are owned by the API
 * (manual* options), so only the current page is ever held in the browser.
 */
export function DataTable<T>({
  columns,
  data,
  meta,
  isLoading,
  isFetching,
  error,
  onRetry,
  sorting,
  onSortingChange,
  page,
  onPageChange,
  limit,
  onLimitChange,
  getRowId,
  bulkActions,
  toolbar,
  emptyState,
  onRowClick,
  caption,
}: DataTableProps<T>) {
  const [columnVisibility, setColumnVisibility] = useState<VisibilityState>({});
  const [rowSelection, setRowSelection] = useState<RowSelectionState>({});

  const selectionColumn: ColumnDef<T, unknown> = {
    id: "select",
    enableHiding: false,
    header: ({ table }) => (
      <input
        type="checkbox"
        aria-label="Select all rows on this page"
        className="accent-brand-600 size-4"
        checked={table.getIsAllPageRowsSelected()}
        ref={(checkboxElement) => {
          if (checkboxElement) checkboxElement.indeterminate = table.getIsSomePageRowsSelected();
        }}
        onChange={table.getToggleAllPageRowsSelectedHandler()}
      />
    ),
    cell: ({ row }) => (
      <input
        type="checkbox"
        aria-label="Select row"
        className="accent-brand-600 size-4"
        checked={row.getIsSelected()}
        onClick={(event) => event.stopPropagation()}
        onChange={row.getToggleSelectedHandler()}
      />
    ),
  };

  const table = useReactTable({
    data: data ?? [],
    columns: bulkActions ? [selectionColumn, ...columns] : columns,
    getRowId,
    getCoreRowModel: getCoreRowModel(),
    manualPagination: true,
    manualSorting: true,
    manualFiltering: true,
    enableSortingRemoval: false,
    pageCount: meta?.totalPages ?? -1,
    defaultColumn: { enableSorting: false },
    state: {
      sorting,
      columnVisibility,
      rowSelection,
      pagination: { pageIndex: page - 1, pageSize: limit },
    },
    onSortingChange: (updater) =>
      onSortingChange(typeof updater === "function" ? updater(sorting) : updater),
    onColumnVisibilityChange: setColumnVisibility,
    onRowSelectionChange: setRowSelection,
    enableRowSelection: Boolean(bulkActions),
  });

  const hideableColumns = table.getAllLeafColumns().filter((column) => column.getCanHide() && column.id !== "actions");
  const columnToggle = (
    <details className="relative">
      <summary className="flex h-10 cursor-pointer list-none items-center rounded-lg border border-stone-300 bg-white px-3 text-sm text-stone-700 hover:bg-stone-50">
        Columns
      </summary>
      <div className="absolute right-0 z-20 mt-1 w-52 rounded-lg border border-stone-200 bg-white p-2 shadow-lg">
        {hideableColumns.map((column) => (
          <label
            key={column.id}
            className="flex cursor-pointer items-center gap-2 rounded px-2 py-1.5 text-sm hover:bg-stone-50"
          >
            <input
              type="checkbox"
              className="accent-brand-600 size-4"
              checked={column.getIsVisible()}
              onChange={column.getToggleVisibilityHandler()}
            />
            {typeof column.columnDef.header === "string" ? column.columnDef.header : column.id}
          </label>
        ))}
      </div>
    </details>
  );

  const selectedRecords = table.getSelectedRowModel().rows.map((selectedRow) => selectedRow.original);
  const visibleColumnCount = table.getVisibleLeafColumns().length;

  return (
    <div className="rounded-xl border border-stone-200 bg-white shadow-sm">
      {toolbar && <div className="border-b border-stone-100 p-3">{toolbar({ columnToggle })}</div>}
      {bulkActions && selectedRecords.length > 0 && (
        <div className="bg-brand-50 flex items-center gap-3 border-b border-stone-100 px-4 py-2 text-sm">
          <span className="text-brand-800 font-medium">{selectedRecords.length} selected</span>
          {bulkActions(selectedRecords, () => setRowSelection({}))}
        </div>
      )}
      <div
        className={cn(
          "relative overflow-x-auto",
          isFetching && !isLoading && "opacity-70 transition-opacity",
        )}
      >
        <table className="w-full min-w-[640px] text-left text-sm">
          {caption && <caption className="sr-only">{caption}</caption>}
          <thead className="bg-stone-50 text-xs tracking-wide text-stone-500 uppercase">
            {table.getHeaderGroups().map((headerGroup) => (
              <tr key={headerGroup.id}>
                {headerGroup.headers.map((header) => {
                  const sortDirection = header.column.getIsSorted();
                  return (
                    <th
                      key={header.id}
                      scope="col"
                      aria-sort={sortDirection ? (sortDirection === "desc" ? "descending" : "ascending") : undefined}
                      className="px-4 py-3 font-medium whitespace-nowrap"
                    >
                      {header.isPlaceholder ? null : header.column.getCanSort() ? (
                        <button
                          type="button"
                          onClick={header.column.getToggleSortingHandler()}
                          className="inline-flex items-center gap-1 uppercase hover:text-stone-900"
                        >
                          {flexRender(header.column.columnDef.header, header.getContext())}
                          {sortDirection === "asc" ? (
                            <ArrowUp className="size-3.5" />
                          ) : sortDirection === "desc" ? (
                            <ArrowDown className="size-3.5" />
                          ) : (
                            <ChevronsUpDown className="size-3.5 opacity-50" />
                          )}
                        </button>
                      ) : (
                        flexRender(header.column.columnDef.header, header.getContext())
                      )}
                    </th>
                  );
                })}
              </tr>
            ))}
          </thead>
          <tbody className="divide-y divide-stone-100">
            {isLoading ? (
              Array.from({ length: Math.min(limit, 8) }, (_, skeletonRowIndex) => (
                <tr key={skeletonRowIndex}>
                  {Array.from({ length: visibleColumnCount }, (_, skeletonColumnIndex) => (
                    <td key={skeletonColumnIndex} className="px-4 py-3.5">
                      <Skeleton className="h-4 w-full max-w-36" />
                    </td>
                  ))}
                </tr>
              ))
            ) : error ? (
              <tr>
                <td colSpan={visibleColumnCount}>
                  <ErrorState error={error} onRetry={onRetry} />
                </td>
              </tr>
            ) : table.getRowModel().rows.length === 0 ? (
              <tr>
                <td colSpan={visibleColumnCount}>
                  {emptyState ?? <EmptyState title="No records found" />}
                </td>
              </tr>
            ) : (
              table.getRowModel().rows.map((row) => (
                <tr
                  key={row.id}
                  onClick={onRowClick ? () => onRowClick(row.original) : undefined}
                  className={cn(
                    "hover:bg-stone-50/70",
                    row.getIsSelected() && "bg-brand-50/50",
                    onRowClick && "cursor-pointer",
                  )}
                >
                  {row.getVisibleCells().map((cell) => (
                    <td key={cell.id} className="px-4 py-3 align-middle">
                      {flexRender(cell.column.columnDef.cell, cell.getContext())}
                    </td>
                  ))}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
      {meta && (
        <DataTablePagination
          meta={meta}
          page={page}
          limit={limit}
          onPageChange={onPageChange}
          onLimitChange={onLimitChange}
        />
      )}
    </div>
  );
}
