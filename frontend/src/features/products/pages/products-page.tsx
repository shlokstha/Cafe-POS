import { useMemo, useState } from "react";
import { Ban, CheckCircle2, Plus } from "lucide-react";
import { useNavigate } from "react-router";
import { PageHeader } from "@/components/common/page-header";
import { ConfirmDialog } from "@/components/feedback/confirm-dialog";
import { EmptyState } from "@/components/feedback/states";
import { DataTable, SearchInput } from "@/components/tables";
import { Button, SegmentedControl, Select } from "@/components/ui";
import { useCategoryOptions } from "@/features/categories";
import { useFormatters } from "@/features/settings";
import { useListState } from "@/hooks/use-list-state";
import { productsColumns } from "../components/products-columns";
import {
  useArchiveProduct,
  useProducts,
  useRestoreProduct,
  useSetAvailability,
} from "../hooks/use-products";
import type { ProductListItem } from "../types/product.types";

type ProductFilters = {
  archived: boolean;
  categoryId?: string;
  isActive?: boolean;
  isAvailable?: boolean;
};

const serializeBooleanFilter = (filterValue: boolean | undefined) => (filterValue === undefined ? "" : String(filterValue));
const parseBooleanFilter = (inputValue: string) => (inputValue === "" ? undefined : inputValue === "true");

export default function ProductsPage() {
  const navigate = useNavigate();
  const { money } = useFormatters();
  const categoryOptionsQuery = useCategoryOptions();
  const productListState = useListState<ProductFilters>({ sortBy: "name", filters: { archived: false } });
  const productsQuery = useProducts(productListState.params);
  const archiveProductMutation = useArchiveProduct();
  const restoreProductMutation = useRestoreProduct();
  const setAvailabilityMutation = useSetAvailability();
  const [productToArchive, setProductToArchive] = useState<ProductListItem | null>(null);

  const columns = useMemo(
    () =>
      productsColumns({
        money,
        onEdit: (product) => navigate(`/products/${product.id}`),
        onToggleAvailability: (product) =>
          setAvailabilityMutation.mutate({ ids: [product.id], isAvailable: !product.isAvailable }),
        onArchive: setProductToArchive,
        onRestore: (product) => restoreProductMutation.mutate(product.id),
      }),
    [money, navigate, setAvailabilityMutation, restoreProductMutation],
  );

  const filtered = Boolean(
    productListState.search ||
      productListState.filters.categoryId ||
      productListState.filters.isActive !== undefined ||
      productListState.filters.isAvailable !== undefined,
  );

  return (
    <>
      <PageHeader
        title="Products"
        description="Items sold on the POS, with pricing, variants and add-ons."
        actions={
          <Button onClick={() => navigate("/products/new")}>
            <Plus className="size-4" />
            New product
          </Button>
        }
      />
      <DataTable
        caption="Products"
        columns={columns}
        data={productsQuery.data?.items}
        meta={productsQuery.data?.meta}
        isLoading={productsQuery.isLoading}
        isFetching={productsQuery.isFetching}
        error={productsQuery.error}
        onRetry={() => void productsQuery.refetch()}
        sorting={productListState.sorting}
        onSortingChange={productListState.setSorting}
        page={productListState.page}
        onPageChange={productListState.setPage}
        limit={productListState.limit}
        onLimitChange={productListState.setLimit}
        getRowId={(product) => product.id}
        onRowClick={(product) => !product.archivedAt && navigate(`/products/${product.id}`)}
        bulkActions={
          productListState.filters.archived
            ? undefined
            : (selected, clear) => (
                <>
                  <Button
                    size="sm"
                    variant="outline"
                    loading={setAvailabilityMutation.isPending}
                    onClick={() =>
                      setAvailabilityMutation.mutate(
                        { ids: selected.map((product) => product.id), isAvailable: false },
                        { onSettled: clear },
                      )
                    }
                  >
                    <Ban className="size-4" />
                    Mark unavailable
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    loading={setAvailabilityMutation.isPending}
                    onClick={() =>
                      setAvailabilityMutation.mutate(
                        { ids: selected.map((product) => product.id), isAvailable: true },
                        { onSettled: clear },
                      )
                    }
                  >
                    <CheckCircle2 className="size-4" />
                    Mark available
                  </Button>
                </>
              )
        }
        toolbar={({ columnToggle }) => (
          <div className="flex flex-wrap items-center gap-2">
            <SearchInput
              value={productListState.search}
              onChange={productListState.setSearch}
              placeholder="Search name or SKU"
            />
            <Select
              aria-label="Filter by category"
              className="w-full sm:w-44"
              value={productListState.filters.categoryId ?? ""}
              onChange={(event) => productListState.setFilter("categoryId", event.target.value || undefined)}
            >
              <option value="">All categories</option>
              {categoryOptionsQuery.data?.map((categoryOption) => (
                <option key={categoryOption.id} value={categoryOption.id}>
                  {categoryOption.name}
                </option>
              ))}
            </Select>
            <Select
              aria-label="Filter by status"
              className="w-full sm:w-36"
              value={serializeBooleanFilter(productListState.filters.isActive)}
              onChange={(event) => productListState.setFilter("isActive", parseBooleanFilter(event.target.value))}
            >
              <option value="">Any status</option>
              <option value="true">Active</option>
              <option value="false">Inactive</option>
            </Select>
            <Select
              aria-label="Filter by availability"
              className="w-full sm:w-40"
              value={serializeBooleanFilter(productListState.filters.isAvailable)}
              onChange={(event) => productListState.setFilter("isAvailable", parseBooleanFilter(event.target.value))}
            >
              <option value="">Any availability</option>
              <option value="true">Available</option>
              <option value="false">Sold out</option>
            </Select>
            <SegmentedControl<"active" | "archived">
              ariaLabel="Product view"
              value={productListState.filters.archived ? "archived" : "active"}
              onChange={(archiveView) => productListState.setFilter("archived", archiveView === "archived")}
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
            title={filtered ? "No matching products" : "No products yet"}
            description={
              filtered ? "Try different filters." : "Create your first product to start selling."
            }
            action={
              !filtered && !productListState.filters.archived ? (
                <Button size="sm" onClick={() => navigate("/products/new")}>
                  New product
                </Button>
              ) : undefined
            }
          />
        }
      />
      <ConfirmDialog
        open={Boolean(productToArchive)}
        title="Archive product?"
        description={
          <>
            “{productToArchive?.name}” will be removed from the POS. Historical orders and receipts keep
            their recorded name and price. You can restore it later.
          </>
        }
        confirmLabel="Archive"
        loading={archiveProductMutation.isPending}
        onClose={() => setProductToArchive(null)}
        onConfirm={() =>
          productToArchive && archiveProductMutation.mutate(productToArchive.id, { onSettled: () => setProductToArchive(null) })
        }
      />
    </>
  );
}
