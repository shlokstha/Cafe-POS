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

type Filters = { productId?: string; isActive?: boolean };

export default function VariantsPage() {
  const { money } = useFormatters();
  const list = useListState<Filters>({ sortBy: "displayOrder" });
  const query = useVariants(list.params);
  const products = useVariantProductOptions();
  const setDefault = useSetDefaultVariant();

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<Variant | null>(null);
  const [archiving, setArchiving] = useState<Variant | null>(null);

  const columns = useMemo(
    () =>
      variantColumns({
        money,
        onEdit: (v) => {
          setEditing(v);
          setDialogOpen(true);
        },
        onSetDefault: (v) => setDefault.mutate(v.id),
        onArchive: setArchiving,
      }),
    [money, setDefault],
  );

  const openCreate = () => {
    setEditing(null);
    setDialogOpen(true);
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
        getRowId={(v) => v.id}
        toolbar={({ columnToggle }) => (
          <div className="flex flex-wrap items-center gap-2">
            <SearchInput
              value={list.search}
              onChange={list.setSearch}
              placeholder="Search variants or products"
            />
            <Select
              aria-label="Filter by product"
              className="w-full sm:w-56"
              value={list.filters.productId ?? ""}
              onChange={(e) => list.setFilter("productId", e.target.value || undefined)}
            >
              <option value="">All products</option>
              {products.data?.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </Select>
            <Select
              aria-label="Filter by status"
              className="w-full sm:w-40"
              value={list.filters.isActive === undefined ? "" : String(list.filters.isActive)}
              onChange={(e) =>
                list.setFilter(
                  "isActive",
                  e.target.value === "" ? undefined : e.target.value === "true",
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
              list.search || list.filters.productId ? "No matching variants" : "No variants yet"
            }
            description="Add variants such as Small / Medium / Large to products that require a choice."
          />
        }
      />
      <VariantDialog open={dialogOpen} variant={editing} onClose={() => setDialogOpen(false)} />
      <ArchiveVariantDialog variant={archiving} onClose={() => setArchiving(null)} />
    </>
  );
}
