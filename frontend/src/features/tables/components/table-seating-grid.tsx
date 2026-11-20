import { Check, CircleCheck, Layers3, Users, UtensilsCrossed } from "lucide-react";
import { useFormatters } from "@/features/settings";
import { cn } from "@/lib/cn";
import { formatTime } from "@/lib/format";
import type { RestaurantTable } from "../types/table.types";

interface TableSeatingGridProps {
  tables: RestaurantTable[];
  selectedId?: string | null;
  onSelect: (table: RestaurantTable) => void;
  /** Tables that cannot be chosen (e.g. occupied when moving an order). */
  isDisabled?: (table: RestaurantTable) => boolean;
}

/** Touch-friendly table map grouped by section. */
export function TableSeatingGrid({
  tables,
  selectedId,
  onSelect,
  isDisabled,
}: TableSeatingGridProps) {
  const { money, timeZone } = useFormatters();
  const tablesBySection = new Map<string, RestaurantTable[]>();
  for (const table of tables) {
    const sectionName = table.section ?? "Other";
    tablesBySection.set(sectionName, [...(tablesBySection.get(sectionName) ?? []), table]);
  }

  return (
    <div className="space-y-5">
      {[...tablesBySection.entries()].map(([section, sectionTables]) => (
        <section key={section} aria-label={section}>
          <h3 className="mb-2 text-xs font-semibold tracking-wide text-stone-500 uppercase">
            {section}
          </h3>
          <div className="grid grid-cols-[repeat(auto-fill,minmax(9rem,1fr))] gap-4">
            {sectionTables.map((table) => {
              const disabled = isDisabled?.(table) ?? false;
              const isSelected = selectedId === table.id;
              return (
                <button
                  key={table.id}
                  type="button"
                  disabled={disabled}
                  onClick={() => onSelect(table)}
                  aria-pressed={isSelected}
                  aria-label={`Table ${table.name}, floor ${table.section ?? "unassigned"}, ${table.capacity} seats, ${table.isOccupied ? `occupied by ${table.activeOrder?.orderNumber}` : "available"}`}
                  className={cn(
                    "cafe-card flex min-h-36 flex-col items-start justify-between gap-4 rounded-2xl border p-4 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-40",
                    isSelected
                      ? "border-brand-600 bg-brand-50 ring-brand-200 ring-2"
                      : table.isOccupied
                        ? "border-amber-300 bg-amber-50 hover:bg-amber-100"
                        : "border-brand-200 hover:bg-brand-50 bg-white",
                  )}
                >
                  <div className="flex w-full items-start justify-between gap-2">
                    <span className="min-w-0">
                      <span className="block text-3xl font-semibold tracking-tight break-words tabular-nums">
                        {table.name}
                      </span>
                      <span className="mt-1 flex items-start gap-1 text-xs text-stone-500">
                        <Layers3 className="mt-0.5 size-3 shrink-0" aria-hidden />
                        <span className="break-words">{table.section ?? "Unassigned floor"}</span>
                      </span>
                    </span>
                    <span className="flex shrink-0 items-center gap-1 text-xs text-stone-500">
                      <Users className="size-3.5" aria-hidden />
                      {table.activeOrder?.guestCount ?? table.capacity}
                    </span>
                  </div>
                  {table.activeOrder ? (
                    <div className="text-xs">
                      <p className="font-medium text-amber-800">{table.activeOrder.orderNumber}</p>
                      <p className="text-stone-600">
                        {money(table.activeOrder.total)} ·{" "}
                        {formatTime(table.activeOrder.createdAt, timeZone)}
                      </p>
                    </div>
                  ) : null}
                  <span className="mt-auto flex w-full flex-wrap items-center justify-between gap-1.5">
                    <span
                      className={cn(
                        "flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium",
                        table.isOccupied
                          ? "bg-amber-100 text-amber-800"
                          : "bg-brand-50 text-brand-700",
                      )}
                    >
                      {table.isOccupied ? (
                        <UtensilsCrossed className="size-3.5" aria-hidden />
                      ) : (
                        <CircleCheck className="size-3.5" aria-hidden />
                      )}
                      {table.isOccupied ? "Occupied" : "Available"}
                    </span>
                    {isSelected && (
                      <span className="text-brand-800 flex items-center gap-1 text-[11px] font-semibold">
                        <Check className="size-3.5" aria-hidden />
                        Selected
                      </span>
                    )}
                  </span>
                </button>
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );
}
