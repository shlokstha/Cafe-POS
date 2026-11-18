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

interface ProductCustomizeDialogProps {
  product: CatalogProduct | null;
  /** Existing customization when editing a line. */
  initial?: LineCustomization | null;
  confirmLabel?: string;
  pending?: boolean;
  onConfirm: (customization: LineCustomization) => void;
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
}: ProductCustomizeDialogProps) {
  const { money } = useFormatters();
  const [customization, setCustomization] = useState<LineCustomization | null>(null);
  const [touched, setTouched] = useState(false);

  useEffect(() => {
    if (product) {
      setCustomization(initial ?? defaultCustomization(product));
      setTouched(false);
    }
  }, [product, initial]);

  if (!product || !customization) return null;

  const countSelectedAddons = (addonGroup: CatalogAddonGroup) => customization.addons.filter((addon) => addon.addonGroupId === addonGroup.id).length;
  const addonGroupErrors = Object.fromEntries(
    product.addonGroups.map((addonGroup) => [addonGroup.id, groupSelectionError(addonGroup, countSelectedAddons(addonGroup))]),
  );
  const variantMissing = product.pricingMode === "VARIANT_REQUIRED" && !customization.variantId;
  const isCustomizationInvalid = variantMissing || Object.values(addonGroupErrors).some(Boolean);
  const estimatedUnitPrice = estimateUnitPrice(product, customization);

  const toggleAddon = (addonGroup: CatalogAddonGroup, addonId: string) => {
    setCustomization((previousCustomization) => {
      if (!previousCustomization) return previousCustomization;
      const selected = previousCustomization.addons.some((addon) => addon.addonGroupId === addonGroup.id && addon.addonId === addonId);
      if (addonGroup.selectionType === "SINGLE") {
        const otherGroupAddons = previousCustomization.addons.filter((addon) => addon.addonGroupId !== addonGroup.id);
        // Required single-select groups cannot be cleared, only switched.
        if (selected && addonGroup.isRequired) return previousCustomization;
        return {
          ...previousCustomization,
          addons: selected ? otherGroupAddons : [...otherGroupAddons, { addonGroupId: addonGroup.id, addonId }],
        };
      }
      if (selected)
        return {
          ...previousCustomization,
          addons: previousCustomization.addons.filter((addon) => !(addon.addonGroupId === addonGroup.id && addon.addonId === addonId)),
        };
      if (addonGroup.maxSelections !== null && countSelectedAddons(addonGroup) >= addonGroup.maxSelections) return previousCustomization;
      return { ...previousCustomization, addons: [...previousCustomization.addons, { addonGroupId: addonGroup.id, addonId }] };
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
              disabled={customization.quantity <= 1}
              onClick={() => setCustomization({ ...customization, quantity: customization.quantity - 1 })}
            >
              <Minus className="size-4" />
            </Button>
            <span
              className="w-10 text-center text-lg font-semibold tabular-nums"
              aria-live="polite"
            >
              {customization.quantity}
            </span>
            <Button
              variant="outline"
              size="icon"
              aria-label="Increase quantity"
              onClick={() => setCustomization({ ...customization, quantity: Math.min(999, customization.quantity + 1) })}
            >
              <Plus className="size-4" />
            </Button>
          </div>
          <Button
            size="lg"
            loading={pending}
            onClick={() => {
              setTouched(true);
              if (!isCustomizationInvalid) onConfirm(customization);
            }}
          >
            {confirmLabel} · {money(estimatedUnitPrice * customization.quantity)}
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
              {product.variants.map((variant) => (
                <OptionTile
                  key={variant.id}
                  type="radio"
                  name="variant"
                  checked={customization.variantId === variant.id}
                  onChange={() => setCustomization({ ...customization, variantId: variant.id })}
                  label={variant.name}
                  price={money(variant.price)}
                />
              ))}
            </div>
          </fieldset>
        )}

        {product.addonGroups.map((addonGroup) => (
          <fieldset key={addonGroup.id}>
            <legend className="mb-2 flex w-full items-center justify-between text-sm font-semibold">
              {addonGroup.name}
              <span
                className={cn(
                  "text-xs font-normal",
                  touched && addonGroupErrors[addonGroup.id] ? "text-red-600" : "text-stone-500",
                )}
              >
                {touched && addonGroupErrors[addonGroup.id] ? addonGroupErrors[addonGroup.id] : groupRuleText(addonGroup)}
              </span>
            </legend>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {addonGroup.addons.map((addon) => (
                <OptionTile
                  key={addon.id}
                  type={addonGroup.selectionType === "SINGLE" ? "radio" : "checkbox"}
                  name={`group-${addonGroup.id}`}
                  checked={customization.addons.some((addonSelection) => addonSelection.addonGroupId === addonGroup.id && addonSelection.addonId === addon.id)}
                  onChange={() => toggleAddon(addonGroup, addon.id)}
                  label={addon.name}
                  price={Number(addon.price) > 0 ? `+${money(addon.price)}` : "Free"}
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
            value={customization.notes ?? ""}
            onChange={(event) => setCustomization({ ...customization, notes: event.target.value || null })}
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
