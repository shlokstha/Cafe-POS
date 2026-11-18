import { useMemo, useState } from "react";
import { Plus } from "lucide-react";
import { PageHeader } from "@/components/common/page-header";
import { EmptyState } from "@/components/feedback/states";
import { DataTable, SearchInput } from "@/components/tables";
import { Button, Select } from "@/components/ui";
import { useFormatters } from "@/features/settings";
import { useListState } from "@/hooks/use-list-state";
import { ArchiveVariantDialog } from "../components/archive-variant-dialog";
import { variantColumns } from "../components/variant-columns";
import { VariantDialog } from "../components/variant-dialog";
import { useSetDefaultVariant, useVariantProductOptions, useVariants } from "../hooks/use-variants";
import type { Variant } from "../types/variant.types";

type VariantFilters = { productId?: string; isActive?: boolean };

export default function VariantsPage() {
  const { money } = useFormatters();
  const variantListState = useListState<VariantFilters>({ sortBy: "displayOrder" });
  const variantsQuery = useVariants(variantListState.params);
  const variantProductOptionsQuery = useVariantProductOptions();
  const setDefaultVariantMutation = useSetDefaultVariant();

  const [isVariantDialogOpen, setVariantDialogOpen] = useState(false);
  const [editingVariant, setEditingVariant] = useState<Variant | null>(null);
  const [variantToArchive, setVariantToArchive] = useState<Variant | null>(null);

  const columns = useMemo(
    () =>
      variantColumns({
        money,
        onEdit: (variant) => {
          setEditingVariant(variant);
          setVariantDialogOpen(true);
        },
        onSetDefault: (variant) => setDefaultVariantMutation.mutate(variant.id),
        onArchive: setVariantToArchive,
      }),
    [money, setDefaultVariantMutation],
  );

  const openCreate = () => {
    setEditingVariant(null);
    setVariantDialogOpen(true);
  };

  return (
    <>
      <PageHeader
        title="Variants"
        description="Sizes and options with their own price. Only products set to “Requires a variant” use them."
        actions={
          <Button onClick={openCreate}>
            <Plus className="size-4" />
            New variant
          </Button>
        }
      />
      <DataTable
        caption="Product variants"
        columns={columns}
        data={variantsQuery.data?.items}
        meta={variantsQuery.data?.meta}
        isLoading={variantsQuery.isLoading}
        isFetching={variantsQuery.isFetching}
        error={variantsQuery.error}
        onRetry={() => void variantsQuery.refetch()}
        sorting={variantListState.sorting}
        onSortingChange={variantListState.setSorting}
        page={variantListState.page}
        onPageChange={variantListState.setPage}
        limit={variantListState.limit}
        onLimitChange={variantListState.setLimit}
        getRowId={(variant) => variant.id}
        toolbar={({ columnToggle }) => (
          <div className="flex flex-wrap items-center gap-2">
            <SearchInput
              value={variantListState.search}
              onChange={variantListState.setSearch}
              placeholder="Search variants or products"
            />
            <Select
              aria-label="Filter by product"
              className="w-full sm:w-56"
              value={variantListState.filters.productId ?? ""}
              onChange={(event) => variantListState.setFilter("productId", event.target.value || undefined)}
            >
              <option value="">All products</option>
              {variantProductOptionsQuery.data?.map((productOption) => (
                <option key={productOption.id} value={productOption.id}>
                  {productOption.name}
                </option>
              ))}
            </Select>
            <Select
              aria-label="Filter by status"
              className="w-full sm:w-40"
              value={variantListState.filters.isActive === undefined ? "" : String(variantListState.filters.isActive)}
              onChange={(event) =>
                variantListState.setFilter(
                  "isActive",
                  event.target.value === "" ? undefined : event.target.value === "true",
                )
              }
            >
              <option value="">Any status</option>
              <option value="true">Active</option>
              <option value="false">Inactive</option>
            </Select>
            <div className="ml-auto">{columnToggle}</div>
          </div>
        )}
        emptyState={
          <EmptyState
            title={
              variantListState.search || variantListState.filters.productId ? "No matching variants" : "No variants yet"
            }
            description="Add variants such as Small / Medium / Large to products that require a choice."
          />
        }
      />
      <VariantDialog open={isVariantDialogOpen} variant={editingVariant} onClose={() => setVariantDialogOpen(false)} />
      <ArchiveVariantDialog variant={variantToArchive} onClose={() => setVariantToArchive(null)} />
    </>
  );
}
