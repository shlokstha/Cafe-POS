import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

export interface SimpleColumn<T> {
  header: string;
  cell: (row: T) => ReactNode;
  align?: "left" | "right";
  footer?: ReactNode;
}

/** Small, accessible, non-paginated table for report summaries. */
export function SimpleTable<T>({
  caption,
  columns,
  rows,
  rowKey,
  showFooter,
}: {
  caption: string;
  columns: SimpleColumn<T>[];
  rows: T[];
  rowKey: (row: T) => string;
  showFooter?: boolean;
}) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <caption className="sr-only">{caption}</caption>
        <thead className="bg-stone-50 text-xs tracking-wide text-stone-500 uppercase">
          <tr>
            {columns.map((c) => (
              <th
                key={c.header}
                scope="col"
                className={cn(
                  "px-4 py-2.5 font-medium whitespace-nowrap",
                  c.align === "right" ? "text-right" : "text-left",
                )}
              >
                {c.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-stone-100 tabular-nums">
          {rows.map((r) => (
            <tr key={rowKey(r)} className="hover:bg-stone-50/70">
              {columns.map((c) => (
                <td
                  key={c.header}
                  className={cn("px-4 py-2.5", c.align === "right" && "text-right")}
                >
                  {c.cell(r)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
        {showFooter && rows.length > 0 && (
          <tfoot className="bg-stone-50 font-medium tabular-nums">
            <tr>
              {columns.map((c) => (
                <td
                  key={c.header}
                  className={cn("px-4 py-2.5", c.align === "right" && "text-right")}
                >
                  {c.footer}
                </td>
              ))}
            </tr>
          </tfoot>
        )}
      </table>
    </div>
  );
}
