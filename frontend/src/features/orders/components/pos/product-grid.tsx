import { useMemo, useState } from "react";
import { Coffee, ImageOff, Plus, Search } from "lucide-react";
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

/** Keep uploaded photos; missing or broken uploads get a compact placeholder. */
function ProductTile({
  product,
  categoryName,
  money,
  disabled,
  onPick,
}: {
  product: CatalogProduct;
  categoryName: string;
  money: (value: number) => string;
  disabled?: boolean;
  onPick: ProductGridProps["onPick"];
}) {
  const [failedImageUrl, setFailedImageUrl] = useState<string | null>(null);
  const price = displayPrice(product);
  const unavailable = !product.isAvailable;
  const showPhoto = product.imageUrl && product.imageUrl !== failedImageUrl;

  return (
    <button
      type="button"
      disabled={disabled || unavailable}
      onClick={() => onPick(product)}
      className="cafe-product-card cafe-card group hover:border-brand-500 flex w-full flex-col gap-2 rounded-2xl border border-stone-200 bg-white p-3 text-left transition hover:shadow-md disabled:cursor-not-allowed disabled:opacity-50"
    >
      <span className="flex w-full items-start gap-3">
        <span className="flex size-14 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-stone-100">
          {showPhoto ? (
            <img
              src={product.imageUrl!}
              alt=""
              loading="lazy"
              onError={() => setFailedImageUrl(product.imageUrl)}
              className="size-full object-cover transition-transform duration-300 motion-safe:group-hover:scale-105"
            />
          ) : (
            <span className="flex flex-col items-center gap-1 text-stone-400" aria-hidden>
              <ImageOff className="size-5" strokeWidth={1.5} />
              <span className="text-[9px]">No photo</span>
            </span>
          )}
        </span>
        <span className="min-w-0 flex-1">
          <span className="line-clamp-2 text-sm leading-snug font-semibold text-stone-900">
            {product.name}
          </span>
          <span className="mt-1 block truncate text-[11px] text-stone-500">{categoryName}</span>
        </span>
      </span>
      <span className="mt-auto flex w-full items-center justify-between gap-2">
        <span className="text-brand-700 text-sm font-semibold tabular-nums">
          {price.from && <span className="mr-1 text-xs font-normal text-stone-500">from</span>}
          {money(price.amount)}
        </span>
        {unavailable ? (
          <span className="text-xs font-medium text-stone-500">Unavailable</span>
        ) : (
          <span
            className="bg-brand-50 text-brand-700 group-hover:bg-brand-600 flex size-7 shrink-0 items-center justify-center rounded-full transition-colors group-hover:text-white"
            aria-hidden
          >
            <Plus className="size-4" />
          </span>
        )}
      </span>
    </button>
  );
}

export function ProductGrid({ orderType, onPick, disabled }: ProductGridProps) {
  const catalogQuery = useCatalog(orderType);
  const categoriesQuery = useCategoryOptions();
  const { money } = useFormatters();
  const [categoryId, setCategoryId] = useState<string | "all">("all");
  const [search, setSearch] = useState("");

  const visibleCategories = useMemo(() => {
    const catalogCategoryIds = new Set(catalogQuery.data?.map((product) => product.categoryId));
    return (categoriesQuery.data ?? []).filter(
      (category) => category.isActive && catalogCategoryIds.has(category.id),
    );
  }, [catalogQuery.data, categoriesQuery.data]);

  const products = useMemo(() => {
    const normalizedSearchTerm = search.trim().toLowerCase();
    // Keep the menu grouped in category display order; the catalog is already sorted within a category.
    const categoryDisplayOrder = new Map(
      (categoriesQuery.data ?? []).map((category, categoryIndex) => [category.id, categoryIndex]),
    );
    return (catalogQuery.data ?? [])
      .filter(
        (product) =>
          (categoryId === "all" || product.categoryId === categoryId) &&
          (!normalizedSearchTerm ||
            product.name.toLowerCase().includes(normalizedSearchTerm) ||
            product.description?.toLowerCase().includes(normalizedSearchTerm)),
      )
      .sort(
        (firstProduct, secondProduct) =>
          (categoryDisplayOrder.get(firstProduct.categoryId) ?? 999) -
          (categoryDisplayOrder.get(secondProduct.categoryId) ?? 999),
      );
  }, [catalogQuery.data, categoriesQuery.data, categoryId, search]);

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="shrink-0 space-y-2 border-b border-stone-200 bg-white px-4 py-3">
        <div className="flex items-baseline justify-between gap-2">
          <div>
            <h2 className="cafe-display text-brand-800 text-2xl">On the menu</h2>
          </div>
          {catalogQuery.data && (
            <span className="text-xs text-stone-500">{products.length} items</span>
          )}
        </div>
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
            className="h-11 rounded-xl bg-stone-50 pl-9 text-base"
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
                "flex h-10 shrink-0 items-center gap-2 rounded-xl border px-4 text-sm font-medium transition-colors",
                categoryId === category.id
                  ? "border-brand-700 bg-brand-700 text-white shadow-sm"
                  : "border-stone-200 bg-white text-stone-700 hover:bg-stone-50",
              )}
            >
              {category.name}
              <span
                className={cn(
                  "rounded-md px-1.5 py-0.5 text-[10px] tabular-nums",
                  categoryId === category.id
                    ? "bg-white/15 text-white"
                    : "bg-stone-100 text-stone-500",
                )}
              >
                {
                  (catalogQuery.data ?? []).filter(
                    (product) => category.id === "all" || product.categoryId === category.id,
                  ).length
                }
              </span>
            </button>
          ))}
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto p-4">
        {catalogQuery.isLoading ? (
          <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,12rem),1fr))] gap-3">
            {Array.from({ length: 12 }, (_, i) => (
              <Skeleton key={i} className="h-28 rounded-2xl" />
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
          <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,12rem),1fr))] gap-3">
            {products.map((product) => (
              <ProductTile
                key={product.id}
                product={product}
                categoryName={
                  visibleCategories.find((category) => category.id === product.categoryId)?.name ??
                  "Menu item"
                }
                money={money}
                disabled={disabled}
                onPick={onPick}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
