import { useEffect, useState } from "react";
import { Minus, Plus } from "lucide-react";
import { Button, Dialog, Textarea } from "@/components/ui";
import { useFormatters } from "@/features/settings";
import { cn } from "@/lib/cn";
import type { CatalogAddonGroup, CatalogProduct } from "../../types/order.types";
import {
  defaultCustomization,
  estimateUnitPrice,
  groupRuleText,
  groupSelectionError,
  type LineCustomization,
} from "../../utils/cart";

interface Props {
  product: CatalogProduct | null;
  /** Existing customization when editing a line. */
  initial?: LineCustomization | null;
  confirmLabel?: string;
  pending?: boolean;
  onConfirm: (c: LineCustomization) => void;
  onClose: () => void;
}

/** Variant + add-on picker. Shows rule hints; the server re-validates every selection. */
export function ProductCustomizeDialog({
  product,
  initial,
  confirmLabel = "Add to order",
  pending,
  onConfirm,
  onClose,
}: Props) {
  const { money } = useFormatters();
  const [c, setC] = useState<LineCustomization | null>(null);
  const [touched, setTouched] = useState(false);

  useEffect(() => {
    if (product) {
      setC(initial ?? defaultCustomization(product));
      setTouched(false);
    }
  }, [product, initial]);

  if (!product || !c) return null;

  const countIn = (g: CatalogAddonGroup) => c.addons.filter((a) => a.addonGroupId === g.id).length;
  const errors = Object.fromEntries(
    product.addonGroups.map((g) => [g.id, groupSelectionError(g, countIn(g))]),
  );
  const variantMissing = product.pricingMode === "VARIANT_REQUIRED" && !c.variantId;
  const invalid = variantMissing || Object.values(errors).some(Boolean);
  const unit = estimateUnitPrice(product, c);

  const toggleAddon = (g: CatalogAddonGroup, addonId: string) => {
    setC((prev) => {
      if (!prev) return prev;
      const selected = prev.addons.some((a) => a.addonGroupId === g.id && a.addonId === addonId);
      if (g.selectionType === "SINGLE") {
        const others = prev.addons.filter((a) => a.addonGroupId !== g.id);
        // Required single-select groups cannot be cleared, only switched.
        if (selected && g.isRequired) return prev;
        return {
          ...prev,
          addons: selected ? others : [...others, { addonGroupId: g.id, addonId }],
        };
      }
      if (selected)
        return {
          ...prev,
          addons: prev.addons.filter((a) => !(a.addonGroupId === g.id && a.addonId === addonId)),
        };
      if (g.maxSelections !== null && countIn(g) >= g.maxSelections) return prev;
      return { ...prev, addons: [...prev.addons, { addonGroupId: g.id, addonId }] };
    });
  };

  return (
    <Dialog
      open
      onClose={onClose}
      title={product.name}
      description={product.description ?? undefined}
      size="lg"
      dismissible={!pending}
      footer={
        <div className="flex w-full flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2" role="group" aria-label="Quantity">
            <Button
              variant="outline"
              size="icon"
              aria-label="Decrease quantity"
              disabled={c.quantity <= 1}
              onClick={() => setC({ ...c, quantity: c.quantity - 1 })}
            >
              <Minus className="size-4" />
            </Button>
            <span
              className="w-10 text-center text-lg font-semibold tabular-nums"
              aria-live="polite"
            >
              {c.quantity}
            </span>
            <Button
              variant="outline"
              size="icon"
              aria-label="Increase quantity"
              onClick={() => setC({ ...c, quantity: Math.min(999, c.quantity + 1) })}
            >
              <Plus className="size-4" />
            </Button>
          </div>
          <Button
            size="lg"
            loading={pending}
            onClick={() => {
              setTouched(true);
              if (!invalid) onConfirm(c);
            }}
          >
            {confirmLabel} · {money(unit * c.quantity)}
          </Button>
        </div>
      }
    >
      <div className="space-y-6">
        {product.pricingMode === "VARIANT_REQUIRED" && (
          <fieldset>
            <legend className="mb-2 flex w-full items-center justify-between text-sm font-semibold">
              Size / option
              <span
                className={cn(
                  "text-xs font-normal",
                  touched && variantMissing ? "text-red-600" : "text-stone-500",
                )}
              >
                Required
              </span>
            </legend>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {product.variants.map((v) => (
                <OptionTile
                  key={v.id}
                  type="radio"
                  name="variant"
                  checked={c.variantId === v.id}
                  onChange={() => setC({ ...c, variantId: v.id })}
                  label={v.name}
                  price={money(v.price)}
                />
              ))}
            </div>
          </fieldset>
        )}

        {product.addonGroups.map((g) => (
          <fieldset key={g.id}>
            <legend className="mb-2 flex w-full items-center justify-between text-sm font-semibold">
              {g.name}
              <span
                className={cn(
                  "text-xs font-normal",
                  touched && errors[g.id] ? "text-red-600" : "text-stone-500",
                )}
              >
                {touched && errors[g.id] ? errors[g.id] : groupRuleText(g)}
              </span>
            </legend>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {g.addons.map((a) => (
                <OptionTile
                  key={a.id}
                  type={g.selectionType === "SINGLE" ? "radio" : "checkbox"}
                  name={`group-${g.id}`}
                  checked={c.addons.some((s) => s.addonGroupId === g.id && s.addonId === a.id)}
                  onChange={() => toggleAddon(g, a.id)}
                  label={a.name}
                  price={Number(a.price) > 0 ? `+${money(a.price)}` : "Free"}
                />
              ))}
            </div>
          </fieldset>
        ))}

        <div>
          <label htmlFor="line-notes" className="mb-1.5 block text-sm font-semibold">
            Notes
          </label>
          <Textarea
            id="line-notes"
            rows={2}
            maxLength={300}
            placeholder="e.g. Less sugar, extra hot"
            value={c.notes ?? ""}
            onChange={(e) => setC({ ...c, notes: e.target.value || null })}
          />
        </div>
      </div>
    </Dialog>
  );
}

function OptionTile({
  type,
  name,
  checked,
  onChange,
  label,
  price,
}: {
  type: "radio" | "checkbox";
  name: string;
  checked: boolean;
  onChange: () => void;
  label: string;
  price: string;
}) {
  return (
    <label
      className={cn(
        "has-[:focus-visible]:ring-brand-600 flex min-h-14 cursor-pointer flex-col justify-center rounded-xl border-2 px-3 py-2 transition-colors has-[:focus-visible]:ring-2",
        checked
          ? "border-brand-600 bg-brand-50"
          : "border-stone-200 bg-white hover:border-stone-300",
      )}
    >
      <input type={type} name={name} checked={checked} onChange={onChange} className="sr-only" />
      <span className="text-sm font-medium">{label}</span>
      <span className="text-xs text-stone-500 tabular-nums">{price}</span>
    </label>
  );
}
