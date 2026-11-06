import { forwardRef, type InputHTMLAttributes } from "react";
import { Input } from "@/components/ui";
import { cn } from "@/lib/cn";

/** Text input for decimal amounts; values stay strings to avoid float rounding. */
export const MoneyInput = forwardRef<
  HTMLInputElement,
  InputHTMLAttributes<HTMLInputElement> & { prefix?: string }
>(({ prefix, className, ...props }, ref) => (
  <div className="relative">
    {prefix && (
      <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-sm text-stone-500">
        {prefix}
      </span>
    )}
    <Input
      ref={ref}
      inputMode="decimal"
      autoComplete="off"
      className={cn("tabular-nums", prefix && "pl-11", className)}
      {...props}
    />
  </div>
));
MoneyInput.displayName = "MoneyInput";
