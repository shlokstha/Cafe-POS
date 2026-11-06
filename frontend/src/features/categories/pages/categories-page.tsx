import { useMemo, useState } from "react";
import { Plus } from "lucide-react";
import { PageHeader } from "@/components/common/page-header";
import { ConfirmDialog } from "@/components/feedback/confirm-dialog";
import { EmptyState } from "@/components/feedback/states";
import { DataTable, SearchInput } from "@/components/tables";
import { Button, SegmentedControl } from "@/components/ui";
import { useListState } from "@/hooks/use-list-state";
import { CategoryDialog } from "../components/category-dialog";
import { categoryColumns } from "../components/category-columns";
import { MoveProductsDialog } from "../components/move-products-dialog";
import { useArchiveCategory, useCategories, useRestoreCategory } from "../hooks/use-categories";
import type { Category } from "../types/category.types";

type View = "active" | "archived";

export default function CategoriesPage() {
  const list = useListState<{ archived: boolean }>({
    sortBy: "displayOrder",
    filters: { archived: false },
  });
  const query = useCategories(list.params);
  const archive = useArchiveCategory();
  const restore = useRestoreCategory();

  const [editing, setEditing] = useState<Category | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [archiving, setArchiving] = useState<Category | null>(null);
  const [moving, setMoving] = useState<Category | null>(null);

  const columns = useMemo(
    () =>
      categoryColumns({
        onEdit: (c) => {
          setEditing(c);
          setDialogOpen(true);
        },
        onArchive: setArchiving,
        onRestore: (c) => restore.mutate(c.id),
        onMove: setMoving,
      }),
    [restore],
  );

  const openCreate = () => {
    setEditing(null);
    setDialogOpen(true);
  };

  return (
    <>
      <PageHeader
        title="Categories"
        description="Group products on the POS menu."
        actions={
          <Button onClick={openCreate}>
            <Plus className="size-4" />
            New category
          </Button>
        }
      />
      <DataTable
        caption="Categories"
        columns={columns}
        data={query.data?.items}
        meta={query.data?.meta}
        isLoading={query.isLoading}
        isFetching={query.isFetching}
        error={query.error}
        onRetry={() => void query.refetch()}
        sorting={list.sorting}
        onSortingChange={list.setSorting}
        page={list.page}
        onPageChange={list.setPage}
        limit={list.limit}
        onLimitChange={list.setLimit}
        getRowId={(c) => c.id}
        toolbar={({ columnToggle }) => (
          <div className="flex flex-wrap items-center gap-2">
            <SearchInput
              value={list.search}
              onChange={list.setSearch}
              placeholder="Search categories"
            />
            <SegmentedControl<View>
              ariaLabel="Category view"
              value={list.filters.archived ? "archived" : "active"}
              onChange={(v) => list.setFilter("archived", v === "archived")}
              options={[
                { value: "active", label: "Current" },
                { value: "archived", label: "Archived" },
              ]}
            />
            <div className="ml-auto">{columnToggle}</div>
          </div>
        )}
        emptyState={
          <EmptyState
            title={list.search ? "No matching categories" : "No categories yet"}
            description={
              list.search
                ? "Try a different search."
                : "Create a category to start building your menu."
            }
            action={
              !list.search && !list.filters.archived ? (
                <Button size="sm" onClick={openCreate}>
                  New category
                </Button>
              ) : undefined
            }
          />
        }
      />

      <CategoryDialog open={dialogOpen} category={editing} onClose={() => setDialogOpen(false)} />
      <MoveProductsDialog category={moving} onClose={() => setMoving(null)} />
      <ConfirmDialog
        open={Boolean(archiving)}
        title="Archive category?"
        description={
          <>
            “{archiving?.name}” will be hidden from the POS and menu lists. Categories that still
            contain products cannot be archived — move or archive those products first.
          </>
        }
        confirmLabel="Archive"
        loading={archive.isPending}
        onClose={() => setArchiving(null)}
        onConfirm={() =>
          archiving && archive.mutate(archiving.id, { onSettled: () => setArchiving(null) })
        }
      />
    </>
  );
}
