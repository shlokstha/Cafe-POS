import { useMemo, useState } from "react";
import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import { useFieldArray, type Control, type UseFormSetValue } from "react-hook-form";
import { Button, Select } from "@/components/ui";
import { useFormatters } from "@/features/settings";
import { useAddonOptions } from "../hooks/use-addons";
import type { AddonGroupFormValues } from "../schemas/addon-schema";
import type { AddonGroupItem } from "../types/addon.types";

interface AddonItemsEditorProps {
  control: Control<AddonGroupFormValues>;
  setValue: UseFormSetValue<AddonGroupFormValues>;
  /** Single-select groups allow only one default, so the toggle behaves like a radio. */
  singleDefault: boolean;
  /** Names for items that may no longer be in the options list (e.g. archived add-ons). */
  knownItems?: AddonGroupItem[];
  error?: string;
}

export function AddonItemsEditor({
  control,
  setValue,
  singleDefault,
  knownItems = [],
  error,
}: AddonItemsEditorProps) {
  const { money } = useFormatters();
  const addonOptionsQuery = useAddonOptions();
  const { fields, append, remove: removeAddonField, move } = useFieldArray({ control, name: "items" });
  const [selectedAddonId, setSelectedAddonId] = useState("");

  const addonDetailsById = useMemo(() => {
    const addonDetailsMap = new Map<string, { name: string; price: string; isActive: boolean }>();
    knownItems.forEach((addonItem) =>
      addonDetailsMap.set(addonItem.addonId, { name: addonItem.name, price: addonItem.price, isActive: addonItem.isActive }),
    );
    addonOptionsQuery.data?.forEach((addon) =>
      addonDetailsMap.set(addon.id, { name: addon.name, price: addon.price, isActive: addon.isActive }),
    );
    return addonDetailsMap;
  }, [addonOptionsQuery.data, knownItems]);

  const selectedAddonIds = new Set(fields.map((addonField) => addonField.addonId));
  const availableAddons = addonOptionsQuery.data?.filter((addon) => !selectedAddonIds.has(addon.id)) ?? [];

  const toggleDefaultAddon = (index: number, checked: boolean) => {
    if (checked && singleDefault)
      fields.forEach((_, itemIndex) => itemIndex !== index && setValue(`items.${itemIndex}.isDefault`, false));
    setValue(`items.${index}.isDefault`, checked, { shouldValidate: true });
  };

  return (
    <div className="space-y-3">
      <div className="flex gap-2">
        <Select
          aria-label="Choose an add-on to include"
          value={selectedAddonId}
          onChange={(event) => setSelectedAddonId(event.target.value)}
          className="flex-1"
        >
          <option value="">{addonOptionsQuery.isLoading ? "Loading add-ons…" : "Choose an add-on…"}</option>
          {availableAddons.map((addon) => (
            <option key={addon.id} value={addon.id}>
              {addon.name} · {money(addon.price)}
              {!addon.isActive ? " (inactive)" : ""}
            </option>
          ))}
        </Select>
        <Button
          variant="outline"
          disabled={!selectedAddonId}
          onClick={() => {
            append({ addonId: selectedAddonId, isDefault: false });
            setSelectedAddonId("");
          }}
        >
          <Plus className="size-4" />
          Add
        </Button>
      </div>

      {fields.length === 0 ? (
        <p className="rounded-lg border border-dashed border-stone-300 px-4 py-6 text-center text-sm text-stone-500">
          No add-ons in this group yet.
        </p>
      ) : (
        <ul className="divide-y divide-stone-100 rounded-lg border border-stone-200">
          {fields.map((field, index) => {
            const addonDetails = addonDetailsById.get(field.addonId);
            return (
              <li key={field.id} className="flex flex-wrap items-center gap-3 px-3 py-2">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-stone-900">
                    {addonDetails?.name ?? "Unknown add-on"}
                    {addonDetails && !addonDetails.isActive && (
                      <span className="ml-2 text-xs text-amber-700">(inactive)</span>
                    )}
                  </p>
                  <p className="text-xs text-stone-500 tabular-nums">
                    {addonDetails ? money(addonDetails.price) : "—"}
                  </p>
                </div>
                <label className="flex items-center gap-2 text-sm text-stone-700">
                  <input
                    type="checkbox"
                    className="accent-brand-600 size-4"
                    checked={field.isDefault}
                    onChange={(event) => toggleDefaultAddon(index, event.target.checked)}
                  />
                  Default
                </label>
                <div className="flex gap-1">
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    aria-label="Move up"
                    disabled={index === 0}
                    onClick={() => move(index, index - 1)}
                  >
                    <ArrowUp className="size-4" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    aria-label="Move down"
                    disabled={index === fields.length - 1}
                    onClick={() => move(index, index + 1)}
                  >
                    <ArrowDown className="size-4" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    aria-label="Remove"
                    className="text-red-600"
                    onClick={() => removeAddonField(index)}
                  >
                    <Trash2 className="size-4" />
                  </Button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
      {error && <p className="text-sm text-red-600">{error}</p>}
    </div>
  );
}
