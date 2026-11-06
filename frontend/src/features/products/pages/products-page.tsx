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

type Filters = {
  archived: boolean;
  categoryId?: string;
  isActive?: boolean;
  isAvailable?: boolean;
};

const boolValue = (v: boolean | undefined) => (v === undefined ? "" : String(v));
const parseBool = (v: string) => (v === "" ? undefined : v === "true");

export default function ProductsPage() {
  const navigate = useNavigate();
  const { money } = useFormatters();
  const categories = useCategoryOptions();
  const list = useListState<Filters>({ sortBy: "name", filters: { archived: false } });
  const query = useProducts(list.params);
  const archive = useArchiveProduct();
  const restore = useRestoreProduct();
  const availability = useSetAvailability();
  const [archiving, setArchiving] = useState<ProductListItem | null>(null);

  const columns = useMemo(
    () =>
      productsColumns({
        money,
        onEdit: (p) => navigate(`/products/${p.id}`),
        onToggleAvailability: (p) =>
          availability.mutate({ ids: [p.id], isAvailable: !p.isAvailable }),
        onArchive: setArchiving,
        onRestore: (p) => restore.mutate(p.id),
      }),
    [money, navigate, availability, restore],
  );

  const filtered = Boolean(
    list.search ||
      list.filters.categoryId ||
      list.filters.isActive !== undefined ||
      list.filters.isAvailable !== undefined,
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
        getRowId={(p) => p.id}
        onRowClick={(p) => !p.archivedAt && navigate(`/products/${p.id}`)}
        bulkActions={
          list.filters.archived
            ? undefined
            : (selected, clear) => (
                <>
                  <Button
                    size="sm"
                    variant="outline"
                    loading={availability.isPending}
                    onClick={() =>
                      availability.mutate(
                        { ids: selected.map((p) => p.id), isAvailable: false },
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
                    loading={availability.isPending}
                    onClick={() =>
                      availability.mutate(
                        { ids: selected.map((p) => p.id), isAvailable: true },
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
              value={list.search}
              onChange={list.setSearch}
              placeholder="Search name or SKU"
            />
            <Select
              aria-label="Filter by category"
              className="w-full sm:w-44"
              value={list.filters.categoryId ?? ""}
              onChange={(e) => list.setFilter("categoryId", e.target.value || undefined)}
            >
              <option value="">All categories</option>
              {categories.data?.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </Select>
            <Select
              aria-label="Filter by status"
              className="w-full sm:w-36"
              value={boolValue(list.filters.isActive)}
              onChange={(e) => list.setFilter("isActive", parseBool(e.target.value))}
            >
              <option value="">Any status</option>
              <option value="true">Active</option>
              <option value="false">Inactive</option>
            </Select>
            <Select
              aria-label="Filter by availability"
              className="w-full sm:w-40"
              value={boolValue(list.filters.isAvailable)}
              onChange={(e) => list.setFilter("isAvailable", parseBool(e.target.value))}
            >
              <option value="">Any availability</option>
              <option value="true">Available</option>
              <option value="false">Sold out</option>
            </Select>
            <SegmentedControl<"active" | "archived">
              ariaLabel="Product view"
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
            title={filtered ? "No matching products" : "No products yet"}
            description={
              filtered ? "Try different filters." : "Create your first product to start selling."
            }
            action={
              !filtered && !list.filters.archived ? (
                <Button size="sm" onClick={() => navigate("/products/new")}>
                  New product
                </Button>
              ) : undefined
            }
          />
        }
      />
      <ConfirmDialog
        open={Boolean(archiving)}
        title="Archive product?"
        description={
          <>
            “{archiving?.name}” will be removed from the POS. Historical orders and receipts keep
            their recorded name and price. You can restore it later.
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
