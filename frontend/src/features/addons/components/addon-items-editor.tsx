import { useMemo, useState } from "react";
import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import { useFieldArray, type Control, type UseFormSetValue } from "react-hook-form";
import { Button, Select } from "@/components/ui";
import { useFormatters } from "@/features/settings";
import { useAddonOptions } from "../hooks/use-addons";
import type { AddonGroupFormValues } from "../schemas/addon-schema";
import type { AddonGroupItem } from "../types/addon.types";

interface Props {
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
}: Props) {
  const { money } = useFormatters();
  const options = useAddonOptions();
  const { fields, append, remove, move } = useFieldArray({ control, name: "items" });
  const [pick, setPick] = useState("");

  const lookup = useMemo(() => {
    const map = new Map<string, { name: string; price: string; isActive: boolean }>();
    knownItems.forEach((i) =>
      map.set(i.addonId, { name: i.name, price: i.price, isActive: i.isActive }),
    );
    options.data?.forEach((a) =>
      map.set(a.id, { name: a.name, price: a.price, isActive: a.isActive }),
    );
    return map;
  }, [options.data, knownItems]);

  const chosen = new Set(fields.map((f) => f.addonId));
  const available = options.data?.filter((a) => !chosen.has(a.id)) ?? [];

  const toggleDefault = (index: number, checked: boolean) => {
    if (checked && singleDefault)
      fields.forEach((_, i) => i !== index && setValue(`items.${i}.isDefault`, false));
    setValue(`items.${index}.isDefault`, checked, { shouldValidate: true });
  };

  return (
    <div className="space-y-3">
      <div className="flex gap-2">
        <Select
          aria-label="Choose an add-on to include"
          value={pick}
          onChange={(e) => setPick(e.target.value)}
          className="flex-1"
        >
          <option value="">{options.isLoading ? "Loading add-ons…" : "Choose an add-on…"}</option>
          {available.map((a) => (
            <option key={a.id} value={a.id}>
              {a.name} · {money(a.price)}
              {!a.isActive ? " (inactive)" : ""}
            </option>
          ))}
        </Select>
        <Button
          variant="outline"
          disabled={!pick}
          onClick={() => {
            append({ addonId: pick, isDefault: false });
            setPick("");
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
            const info = lookup.get(field.addonId);
            return (
              <li key={field.id} className="flex flex-wrap items-center gap-3 px-3 py-2">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-stone-900">
                    {info?.name ?? "Unknown add-on"}
                    {info && !info.isActive && (
                      <span className="ml-2 text-xs text-amber-700">(inactive)</span>
                    )}
                  </p>
                  <p className="text-xs text-stone-500 tabular-nums">
                    {info ? money(info.price) : "—"}
                  </p>
                </div>
                <label className="flex items-center gap-2 text-sm text-stone-700">
                  <input
                    type="checkbox"
                    className="accent-brand-600 size-4"
                    checked={field.isDefault}
                    onChange={(e) => toggleDefault(index, e.target.checked)}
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
                    onClick={() => remove(index)}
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
