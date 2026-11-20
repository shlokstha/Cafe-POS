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
  featured?: boolean;
}

export function DashboardMetricCard({
  label,
  value,
  definition,
  sub,
  icon,
  size = "lg",
  isLoading,
  featured = false,
}: DashboardMetricCardProps) {
  return (
    <div
      className={cn(
        "cafe-card rounded-2xl border",
        featured ? "border-brand-800 bg-brand-800 text-white" : "border-stone-200 bg-white",
        size === "lg" ? "p-5" : "px-4 py-3",
      )}
    >
      <div
        className={cn(
          "flex items-center gap-2 text-sm",
          featured ? "text-white/75" : "text-stone-500",
        )}
      >
        {icon && (
          <span
            className={cn(
              "rounded-lg p-2",
              featured ? "bg-white/10 text-[#e4bd7b]" : "bg-brand-50 text-brand-600",
            )}
            aria-hidden
          >
            {icon}
          </span>
        )}
        <span className={size === "sm" ? "text-xs" : undefined}>{label}</span>
        <span className="group relative ml-auto">
          <button
            type="button"
            className={cn(
              "rounded p-0.5",
              featured ? "text-white/60 hover:text-white" : "text-stone-400 hover:text-stone-600",
            )}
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
            "mt-3 font-semibold tracking-tight tabular-nums",
            featured ? "text-white" : "text-stone-900",
            size === "lg" ? "text-2xl 2xl:text-3xl" : "text-base",
          )}
        >
          {value}
        </p>
      )}
      {sub && !isLoading && (
        <p className={cn("mt-2 text-xs", featured ? "text-white/70" : "text-stone-500")}>{sub}</p>
      )}
    </div>
  );
}
