import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

export interface ReportTableColumn<T> {
  header: string;
  cell: (row: T) => ReactNode;
  align?: "left" | "right";
  footer?: ReactNode;
}

/** Small, accessible, non-paginated table for report summaries. */
export function ReportTable<T>({
  caption,
  columns,
  rows,
  rowKey,
  showFooter,
}: {
  caption: string;
  columns: ReportTableColumn<T>[];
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
            {columns.map((column) => (
              <th
                key={column.header}
                scope="col"
                className={cn(
                  "px-4 py-2.5 font-medium whitespace-nowrap",
                  column.align === "right" ? "text-right" : "text-left",
                )}
              >
                {column.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-stone-100 tabular-nums">
          {rows.map((row) => (
            <tr key={rowKey(row)} className="hover:bg-stone-50/70">
              {columns.map((column) => (
                <td
                  key={column.header}
                  className={cn("px-4 py-2.5", column.align === "right" && "text-right")}
                >
                  {column.cell(row)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
        {showFooter && rows.length > 0 && (
          <tfoot className="bg-stone-50 font-medium tabular-nums">
            <tr>
              {columns.map((column) => (
                <td
                  key={column.header}
                  className={cn("px-4 py-2.5", column.align === "right" && "text-right")}
                >
                  {column.footer}
                </td>
              ))}
            </tr>
          </tfoot>
        )}
      </table>
    </div>
  );
}
