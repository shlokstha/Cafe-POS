import { useMemo, useState } from "react";
import { Coffee, Search } from "lucide-react";
import { EmptyState, ErrorState } from "@/components/feedback/states";
import { Input, Skeleton } from "@/components/ui";
import { useCategoryOptions } from "@/features/categories";
import { useFormatters } from "@/features/settings";
import { cn } from "@/lib/cn";
import type { OrderType } from "@/types/api";
import { useCatalog } from "../../hooks/use-orders";
import type { CatalogProduct } from "../../types/order.types";
import { displayPrice } from "../../utils/cart";

interface ProductGridProps {
  orderType: OrderType;
  onPick: (product: CatalogProduct) => void;
  disabled?: boolean;
}

export function ProductGrid({ orderType, onPick, disabled }: ProductGridProps) {
  const catalogQuery = useCatalog(orderType);
  const categoriesQuery = useCategoryOptions();
  const { money } = useFormatters();
  const [categoryId, setCategoryId] = useState<string | "all">("all");
  const [search, setSearch] = useState("");

  const visibleCategories = useMemo(() => {
    const catalogCategoryIds = new Set(catalogQuery.data?.map((product) => product.categoryId));
    return (categoriesQuery.data ?? []).filter((category) => category.isActive && catalogCategoryIds.has(category.id));
  }, [catalogQuery.data, categoriesQuery.data]);

  const products = useMemo(() => {
    const normalizedSearchTerm = search.trim().toLowerCase();
    // Keep the menu grouped in category display order; the catalog is already sorted within a category.
    const categoryDisplayOrder = new Map((categoriesQuery.data ?? []).map((category, categoryIndex) => [category.id, categoryIndex]));
    return (catalogQuery.data ?? [])
      .filter(
        (product) =>
          (categoryId === "all" || product.categoryId === categoryId) &&
          (!normalizedSearchTerm || product.name.toLowerCase().includes(normalizedSearchTerm) || product.description?.toLowerCase().includes(normalizedSearchTerm)),
      )
      .sort((firstProduct, secondProduct) => (categoryDisplayOrder.get(firstProduct.categoryId) ?? 999) - (categoryDisplayOrder.get(secondProduct.categoryId) ?? 999));
  }, [catalogQuery.data, categoriesQuery.data, categoryId, search]);

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="space-y-3 border-b border-stone-200 bg-white px-4 py-3">
        <div className="relative">
          <Search
            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-stone-400"
            aria-hidden
          />
          <Input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search menu…"
            aria-label="Search menu"
            className="h-11 pl-9 text-base"
          />
        </div>
        <div
          role="tablist"
          aria-label="Categories"
          className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1"
        >
          {[{ id: "all", name: "All" }, ...visibleCategories].map((category) => (
            <button
              key={category.id}
              type="button"
              role="tab"
              aria-selected={categoryId === category.id}
              onClick={() => setCategoryId(category.id)}
              className={cn(
                "h-10 shrink-0 rounded-full px-4 text-sm font-medium transition-colors",
                categoryId === category.id
                  ? "bg-stone-900 text-white"
                  : "bg-stone-100 text-stone-700 hover:bg-stone-200",
              )}
            >
              {category.name}
            </button>
          ))}
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto p-4">
        {catalogQuery.isLoading ? (
          <div className="grid grid-cols-[repeat(auto-fill,minmax(9.5rem,1fr))] gap-3">
            {Array.from({ length: 12 }, (_, i) => (
              <Skeleton key={i} className="h-40 rounded-xl" />
            ))}
          </div>
        ) : catalogQuery.error ? (
          <ErrorState error={catalogQuery.error} onRetry={() => void catalogQuery.refetch()} />
        ) : products.length === 0 ? (
          <EmptyState
            icon={<Coffee className="size-6" />}
            title="No products"
            description={
              search ? "Try another search." : "Nothing on the menu for this order type."
            }
          />
        ) : (
          <div className="grid grid-cols-[repeat(auto-fill,minmax(9.5rem,1fr))] gap-3">
            {products.map((product) => {
              const price = displayPrice(product);
              const unavailable = !product.isAvailable;
              return (
                <button
                  key={product.id}
                  type="button"
                  disabled={disabled || unavailable}
                  onClick={() => onPick(product)}
                  className="group hover:border-brand-500 flex flex-col overflow-hidden rounded-xl border border-stone-200 bg-white text-left shadow-sm transition hover:shadow disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <div className="relative aspect-[4/3] w-full bg-stone-100">
                    {product.imageUrl ? (
                      <img
                        src={product.imageUrl}
                        alt=""
                        loading="lazy"
                        className="size-full object-cover"
                      />
                    ) : (
                      <div className="flex size-full items-center justify-center text-2xl font-semibold text-stone-300">
                        {product.name.slice(0, 1)}
                      </div>
                    )}
                    {unavailable && (
                      <span className="absolute inset-x-0 bottom-0 bg-stone-900/75 py-1 text-center text-xs font-medium text-white">
                        Unavailable
                      </span>
                    )}
                  </div>
                  <div className="flex flex-1 flex-col justify-between gap-1 p-2.5">
                    <span className="line-clamp-2 text-sm leading-snug font-medium text-stone-900">
                      {product.name}
                    </span>
                    <span className="text-brand-700 text-sm font-semibold tabular-nums">
                      {price.from && (
                        <span className="mr-1 text-xs font-normal text-stone-500">from</span>
                      )}
                      {money(price.amount)}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
