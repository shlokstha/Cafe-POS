import type { ReactNode } from "react";
import { Info } from "lucide-react";
import { Skeleton } from "@/components/ui";
import { cn } from "@/lib/cn";

interface DashboardMetricCardProps {
  label: string;
  value: ReactNode;
  definition: string;
  sub?: ReactNode;
  icon?: ReactNode;
  size?: "lg" | "sm";
  isLoading?: boolean;
}

export function DashboardMetricCard({
  label,
  value,
  definition,
  sub,
  icon,
  size = "lg",
  isLoading,
}: DashboardMetricCardProps) {
  return (
    <div
      className={cn(
        "rounded-xl border border-stone-200 bg-white shadow-sm",
        size === "lg" ? "p-5" : "px-4 py-3",
      )}
    >
      <div className="flex items-center gap-2 text-sm text-stone-500">
        {icon && (
          <span className="text-stone-400" aria-hidden>
            {icon}
          </span>
        )}
        <span className={size === "sm" ? "text-xs" : undefined}>{label}</span>
        <span className="group relative ml-auto">
          <button
            type="button"
            className="rounded p-0.5 text-stone-300 hover:text-stone-600"
            aria-label={`${label}: ${definition}`}
          >
            <Info className="size-3.5" />
          </button>
          <span
            role="tooltip"
            className="pointer-events-none absolute top-6 right-0 z-10 hidden w-60 rounded-lg bg-stone-900 px-3 py-2 text-xs leading-snug text-white shadow-lg group-focus-within:block group-hover:block"
          >
            {definition}
          </span>
        </span>
      </div>
      {isLoading ? (
        <Skeleton className={cn("mt-2", size === "lg" ? "h-8 w-32" : "h-5 w-20")} />
      ) : (
        <p
          className={cn(
            "mt-1 font-semibold tracking-tight text-stone-900 tabular-nums",
            size === "lg" ? "text-2xl" : "text-base",
          )}
        >
          {value}
        </p>
      )}
      {sub && !isLoading && <p className="mt-0.5 text-xs text-stone-500">{sub}</p>}
    </div>
  );
}
