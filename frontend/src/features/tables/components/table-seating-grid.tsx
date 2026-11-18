import { Users } from "lucide-react";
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
export function TableSeatingGrid({ tables, selectedId, onSelect, isDisabled }: TableSeatingGridProps) {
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
          <div className="grid grid-cols-[repeat(auto-fill,minmax(7.5rem,1fr))] gap-2.5">
            {sectionTables.map((table) => {
              const disabled = isDisabled?.(table) ?? false;
              return (
                <button
                  key={table.id}
                  type="button"
                  disabled={disabled}
                  onClick={() => onSelect(table)}
                  aria-pressed={selectedId === table.id}
                  aria-label={`Table ${table.name}, ${table.capacity} seats, ${table.isOccupied ? `occupied by ${table.activeOrder?.orderNumber}` : "available"}`}
                  className={cn(
                    "flex min-h-24 flex-col items-start justify-between rounded-xl border-2 p-3 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-40",
                    table.isOccupied
                      ? "border-amber-300 bg-amber-50 hover:bg-amber-100"
                      : "border-emerald-200 bg-emerald-50 hover:bg-emerald-100",
                    selectedId === table.id && "ring-brand-600 ring-2 ring-offset-2",
                  )}
                >
                  <div className="flex w-full items-center justify-between">
                    <span className="text-lg font-semibold">{table.name}</span>
                    <span className="flex items-center gap-1 text-xs text-stone-500">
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
