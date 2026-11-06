import { forwardRef, type InputHTMLAttributes, type ReactNode } from "react";
import { cn } from "@/lib/cn";

interface CheckboxProps extends Omit<InputHTMLAttributes<HTMLInputElement>, "type"> {
  label?: ReactNode;
  description?: ReactNode;
}

export const Checkbox = forwardRef<HTMLInputElement, CheckboxProps>(
  ({ className, label, description, ...props }, ref) => (
    <label
      className={cn(
        "inline-flex cursor-pointer items-start gap-2.5",
        props.disabled && "cursor-not-allowed opacity-60",
        className,
      )}
    >
      <input
        ref={ref}
        type="checkbox"
        className="accent-brand-600 mt-0.5 size-4 shrink-0 rounded border-stone-300"
        {...props}
      />
      {(label || description) && (
        <span className="text-sm">
          {label && <span className="font-medium text-stone-800">{label}</span>}
          {description && <span className="block text-stone-500">{description}</span>}
        </span>
      )}
    </label>
  ),
);
Checkbox.displayName = "Checkbox";
