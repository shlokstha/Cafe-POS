import { MoreHorizontal } from "lucide-react";
import { DropdownMenu, type MenuItem } from "@/components/ui";

export function RowActions({
  items,
  label = "Row actions",
}: {
  items: MenuItem[];
  label?: string;
}) {
  return (
    <div className="flex justify-end" onClick={(event) => event.stopPropagation()}>
      <DropdownMenu
        items={items}
        trigger={(props) => (
          <button
            type="button"
            {...props}
            aria-label={label}
            className="rounded-lg p-1.5 text-stone-500 hover:bg-stone-100 hover:text-stone-900"
          >
            <MoreHorizontal className="size-4" />
          </button>
        )}
      />
    </div>
  );
}
