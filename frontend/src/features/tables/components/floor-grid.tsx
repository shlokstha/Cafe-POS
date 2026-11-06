import { Users } from "lucide-react";
import { useFormatters } from "@/features/settings";
import { cn } from "@/lib/cn";
import { formatTime } from "@/lib/format";
import type { RestaurantTable } from "../types/table.types";

interface FloorGridProps {
  tables: RestaurantTable[];
  selectedId?: string | null;
  onSelect: (table: RestaurantTable) => void;
  /** Tables that cannot be chosen (e.g. occupied when moving an order). */
  isDisabled?: (table: RestaurantTable) => boolean;
}

/** Touch-friendly table map grouped by section. */
export function FloorGrid({ tables, selectedId, onSelect, isDisabled }: FloorGridProps) {
  const { money, timeZone } = useFormatters();
  const sections = new Map<string, RestaurantTable[]>();
  for (const t of tables) {
    const key = t.section ?? "Other";
    sections.set(key, [...(sections.get(key) ?? []), t]);
  }

  return (
    <div className="space-y-5">
      {[...sections.entries()].map(([section, list]) => (
        <section key={section} aria-label={section}>
          <h3 className="mb-2 text-xs font-semibold tracking-wide text-stone-500 uppercase">
            {section}
          </h3>
          <div className="grid grid-cols-[repeat(auto-fill,minmax(7.5rem,1fr))] gap-2.5">
            {list.map((t) => {
              const disabled = isDisabled?.(t) ?? false;
              return (
                <button
                  key={t.id}
                  type="button"
                  disabled={disabled}
                  onClick={() => onSelect(t)}
                  aria-pressed={selectedId === t.id}
                  aria-label={`Table ${t.name}, ${t.capacity} seats, ${t.isOccupied ? `occupied by ${t.activeOrder?.orderNumber}` : "available"}`}
                  className={cn(
                    "flex min-h-24 flex-col items-start justify-between rounded-xl border-2 p-3 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-40",
                    t.isOccupied
                      ? "border-amber-300 bg-amber-50 hover:bg-amber-100"
                      : "border-emerald-200 bg-emerald-50 hover:bg-emerald-100",
                    selectedId === t.id && "ring-brand-600 ring-2 ring-offset-2",
                  )}
                >
                  <div className="flex w-full items-center justify-between">
                    <span className="text-lg font-semibold">{t.name}</span>
                    <span className="flex items-center gap-1 text-xs text-stone-500">
                      <Users className="size-3.5" aria-hidden />
                      {t.activeOrder?.guestCount ?? t.capacity}
                    </span>
                  </div>
                  {t.activeOrder ? (
                    <div className="text-xs">
                      <p className="font-medium text-amber-800">{t.activeOrder.orderNumber}</p>
                      <p className="text-stone-600">
                        {money(t.activeOrder.total)} ·{" "}
                        {formatTime(t.activeOrder.createdAt, timeZone)}
                      </p>
                    </div>
                  ) : (
                    <span className="text-xs font-medium text-emerald-700">Available</span>
                  )}
                </button>
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );
}
