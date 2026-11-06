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
  const catalog = useCatalog(orderType);
  const categories = useCategoryOptions();
  const { money } = useFormatters();
  const [categoryId, setCategoryId] = useState<string | "all">("all");
  const [search, setSearch] = useState("");

  const visibleCategories = useMemo(() => {
    const used = new Set(catalog.data?.map((p) => p.categoryId));
    return (categories.data ?? []).filter((c) => c.isActive && used.has(c.id));
  }, [catalog.data, categories.data]);

  const products = useMemo(() => {
    const q = search.trim().toLowerCase();
    // Keep the menu grouped in category display order; the catalog is already sorted within a category.
    const rank = new Map((categories.data ?? []).map((c, i) => [c.id, i]));
    return (catalog.data ?? [])
      .filter(
        (p) =>
          (categoryId === "all" || p.categoryId === categoryId) &&
          (!q || p.name.toLowerCase().includes(q) || p.description?.toLowerCase().includes(q)),
      )
      .sort((a, b) => (rank.get(a.categoryId) ?? 999) - (rank.get(b.categoryId) ?? 999));
  }, [catalog.data, categories.data, categoryId, search]);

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
            onChange={(e) => setSearch(e.target.value)}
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
          {[{ id: "all", name: "All" }, ...visibleCategories].map((c) => (
            <button
              key={c.id}
              type="button"
              role="tab"
              aria-selected={categoryId === c.id}
              onClick={() => setCategoryId(c.id)}
              className={cn(
                "h-10 shrink-0 rounded-full px-4 text-sm font-medium transition-colors",
                categoryId === c.id
                  ? "bg-stone-900 text-white"
                  : "bg-stone-100 text-stone-700 hover:bg-stone-200",
              )}
            >
              {c.name}
            </button>
          ))}
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto p-4">
        {catalog.isLoading ? (
          <div className="grid grid-cols-[repeat(auto-fill,minmax(9.5rem,1fr))] gap-3">
            {Array.from({ length: 12 }, (_, i) => (
              <Skeleton key={i} className="h-40 rounded-xl" />
            ))}
          </div>
        ) : catalog.error ? (
          <ErrorState error={catalog.error} onRetry={() => void catalog.refetch()} />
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
            {products.map((p) => {
              const price = displayPrice(p);
              const unavailable = !p.isAvailable;
              return (
                <button
                  key={p.id}
                  type="button"
                  disabled={disabled || unavailable}
                  onClick={() => onPick(p)}
                  className="group hover:border-brand-500 flex flex-col overflow-hidden rounded-xl border border-stone-200 bg-white text-left shadow-sm transition hover:shadow disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <div className="relative aspect-[4/3] w-full bg-stone-100">
                    {p.imageUrl ? (
                      <img
                        src={p.imageUrl}
                        alt=""
                        loading="lazy"
                        className="size-full object-cover"
                      />
                    ) : (
                      <div className="flex size-full items-center justify-center text-2xl font-semibold text-stone-300">
                        {p.name.slice(0, 1)}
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
                      {p.name}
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
