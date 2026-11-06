import { useState } from "react";
import { ArrowDown, ArrowUp, Plus, X } from "lucide-react";
import { Link } from "react-router";
import { Badge, Button, Select } from "@/components/ui";
import { useAddonGroupOptions } from "@/features/addons";
import type { ProductDetail } from "../types/product.types";

const ruleLabel = (g: { selectionType: "SINGLE" | "MULTIPLE"; isRequired: boolean }) =>
  `${g.selectionType === "SINGLE" ? "Single" : "Multiple"} choice${g.isRequired ? " · required" : " · optional"}`;

interface Props {
  value: string[];
  onChange: (ids: string[]) => void;
  /** Groups already attached (keeps names visible even if a group is archived). */
  attached?: ProductDetail["addonGroups"];
}

/** Ordered multi-select of reusable add-on groups; array order is the POS display order. */
export function AddonGroupPicker({ value, onChange, attached = [] }: Props) {
  const options = useAddonGroupOptions();
  const [pick, setPick] = useState("");
  const byId = new Map<string, { name: string; rule: string; isActive: boolean }>();
  attached.forEach((g) =>
    byId.set(g.addonGroupId, { name: g.name, rule: ruleLabel(g), isActive: g.isActive }),
  );
  options.data?.forEach((g) =>
    byId.set(g.id, { name: g.name, rule: ruleLabel(g), isActive: g.isActive }),
  );
  const available = options.data?.filter((g) => !value.includes(g.id)) ?? [];

  const moveItem = (from: number, to: number) => {
    const next = [...value];
    const [item] = next.splice(from, 1);
    next.splice(to, 0, item!);
    onChange(next);
  };

  return (
    <div className="space-y-3">
      <div className="flex gap-2">
        <Select
          aria-label="Choose an add-on group"
          value={pick}
          onChange={(e) => setPick(e.target.value)}
          className="flex-1"
        >
          <option value="">
            {options.isLoading ? "Loading groups…" : "Choose an add-on group…"}
          </option>
          {available.map((g) => (
            <option key={g.id} value={g.id}>
              {g.name}
              {g.isRequired ? " (required)" : ""}
              {!g.isActive ? " (inactive)" : ""}
            </option>
          ))}
        </Select>
        <Button
          variant="outline"
          disabled={!pick}
          onClick={() => {
            onChange([...value, pick]);
            setPick("");
          }}
        >
          <Plus className="size-4" />
          Attach
        </Button>
      </div>
      {value.length === 0 ? (
        <p className="text-sm text-stone-500">
          No add-on groups. Manage groups on the{" "}
          <Link to="/addons" className="text-brand-700 hover:underline">
            Add-ons page
          </Link>
          .
        </p>
      ) : (
        <ol className="divide-y divide-stone-100 rounded-lg border border-stone-200">
          {value.map((id, index) => {
            const g = byId.get(id);
            return (
              <li key={id} className="flex items-center gap-3 px-3 py-2">
                <span className="w-5 text-xs text-stone-400 tabular-nums">{index + 1}</span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{g?.name ?? "Unknown group"}</p>
                  <p className="text-xs text-stone-500">{g?.rule}</p>
                </div>
                {g && !g.isActive && <Badge tone="warning">Inactive</Badge>}
                <div className="flex gap-1">
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    aria-label="Move up"
                    disabled={index === 0}
                    onClick={() => moveItem(index, index - 1)}
                  >
                    <ArrowUp className="size-4" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    aria-label="Move down"
                    disabled={index === value.length - 1}
                    onClick={() => moveItem(index, index + 1)}
                  >
                    <ArrowDown className="size-4" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    aria-label={`Detach ${g?.name ?? "group"}`}
                    className="text-red-600"
                    onClick={() => onChange(value.filter((v) => v !== id))}
                  >
                    <X className="size-4" />
                  </Button>
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}
