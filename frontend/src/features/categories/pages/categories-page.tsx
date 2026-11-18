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

type CategoryArchiveView = "active" | "archived";

export default function CategoriesPage() {
  const categoryListState = useListState<{ archived: boolean }>({
    sortBy: "displayOrder",
    filters: { archived: false },
  });
  const categoriesQuery = useCategories(categoryListState.params);
  const archiveCategoryMutation = useArchiveCategory();
  const restoreCategoryMutation = useRestoreCategory();

  const [editingCategory, setEditingCategory] = useState<Category | null>(null);
  const [isCategoryDialogOpen, setCategoryDialogOpen] = useState(false);
  const [categoryToArchive, setCategoryToArchive] = useState<Category | null>(null);
  const [moving, setMoving] = useState<Category | null>(null);

  const columns = useMemo(
    () =>
      categoryColumns({
        onEdit: (category) => {
          setEditingCategory(category);
          setCategoryDialogOpen(true);
        },
        onArchive: setCategoryToArchive,
        onRestore: (category) => restoreCategoryMutation.mutate(category.id),
        onMove: setMoving,
      }),
    [restoreCategoryMutation],
  );

  const openCreate = () => {
    setEditingCategory(null);
    setCategoryDialogOpen(true);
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
        data={categoriesQuery.data?.items}
        meta={categoriesQuery.data?.meta}
        isLoading={categoriesQuery.isLoading}
        isFetching={categoriesQuery.isFetching}
        error={categoriesQuery.error}
        onRetry={() => void categoriesQuery.refetch()}
        sorting={categoryListState.sorting}
        onSortingChange={categoryListState.setSorting}
        page={categoryListState.page}
        onPageChange={categoryListState.setPage}
        limit={categoryListState.limit}
        onLimitChange={categoryListState.setLimit}
        getRowId={(category) => category.id}
        toolbar={({ columnToggle }) => (
          <div className="flex flex-wrap items-center gap-2">
            <SearchInput
              value={categoryListState.search}
              onChange={categoryListState.setSearch}
              placeholder="Search categories"
            />
            <SegmentedControl<CategoryArchiveView>
              ariaLabel="Category view"
              value={categoryListState.filters.archived ? "archived" : "active"}
              onChange={(archiveView) => categoryListState.setFilter("archived", archiveView === "archived")}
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
            title={categoryListState.search ? "No matching categories" : "No categories yet"}
            description={
              categoryListState.search
                ? "Try a different search."
                : "Create a category to start building your menu."
            }
            action={
              !categoryListState.search && !categoryListState.filters.archived ? (
                <Button size="sm" onClick={openCreate}>
                  New category
                </Button>
              ) : undefined
            }
          />
        }
      />

      <CategoryDialog open={isCategoryDialogOpen} category={editingCategory} onClose={() => setCategoryDialogOpen(false)} />
      <MoveProductsDialog category={moving} onClose={() => setMoving(null)} />
      <ConfirmDialog
        open={Boolean(categoryToArchive)}
        title="Archive category?"
        description={
          <>
            “{categoryToArchive?.name}” will be hidden from the POS and menu lists. Categories that still
            contain products cannot be archived — move or archive those products first.
          </>
        }
        confirmLabel="Archive"
        loading={archiveCategoryMutation.isPending}
        onClose={() => setCategoryToArchive(null)}
        onConfirm={() =>
          categoryToArchive && archiveCategoryMutation.mutate(categoryToArchive.id, { onSettled: () => setCategoryToArchive(null) })
        }
      />
    </>
  );
}
