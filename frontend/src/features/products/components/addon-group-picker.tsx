import { useState } from "react";
import { ArrowDown, ArrowUp, Plus, X } from "lucide-react";
import { Link } from "react-router";
import { Badge, Button, Select } from "@/components/ui";
import { useAddonGroupOptions } from "@/features/addons";
import type { ProductDetail } from "../types/product.types";

const formatAddonGroupRule = (selectionRule: { selectionType: "SINGLE" | "MULTIPLE"; isRequired: boolean }) =>
  `${selectionRule.selectionType === "SINGLE" ? "Single" : "Multiple"} choice${selectionRule.isRequired ? " · required" : " · optional"}`;

interface AddonGroupPickerProps {
  value: string[];
  onChange: (ids: string[]) => void;
  /** Groups already attached (keeps names visible even if a group is archived). */
  attached?: ProductDetail["addonGroups"];
}

/** Ordered multi-select of reusable add-on groups; array order is the POS display order. */
export function AddonGroupPicker({ value: selectedAddonGroupIds, onChange, attached = [] }: AddonGroupPickerProps) {
  const addonGroupOptionsQuery = useAddonGroupOptions();
  const [selectedAddonGroupId, setSelectedAddonGroupId] = useState("");
  const addonGroupDetailsById = new Map<string, { name: string; rule: string; isActive: boolean }>();
  attached.forEach((attachedAddonGroup) =>
    addonGroupDetailsById.set(attachedAddonGroup.addonGroupId, { name: attachedAddonGroup.name, rule: formatAddonGroupRule(attachedAddonGroup), isActive: attachedAddonGroup.isActive }),
  );
  addonGroupOptionsQuery.data?.forEach((addonGroupOption) =>
    addonGroupDetailsById.set(addonGroupOption.id, { name: addonGroupOption.name, rule: formatAddonGroupRule(addonGroupOption), isActive: addonGroupOption.isActive }),
  );
  const availableAddonGroups = addonGroupOptionsQuery.data?.filter((addonGroupOption) => !selectedAddonGroupIds.includes(addonGroupOption.id)) ?? [];

  const moveAddonGroup = (sourceIndex: number, destinationIndex: number) => {
    const reorderedAddonGroupIds = [...selectedAddonGroupIds];
    const [item] = reorderedAddonGroupIds.splice(sourceIndex, 1);
    reorderedAddonGroupIds.splice(destinationIndex, 0, item!);
    onChange(reorderedAddonGroupIds);
  };

  return (
    <div className="space-y-3">
      <div className="flex gap-2">
        <Select
          aria-label="Choose an add-on group"
          value={selectedAddonGroupId}
          onChange={(event) => setSelectedAddonGroupId(event.target.value)}
          className="flex-1"
        >
          <option value="">
            {addonGroupOptionsQuery.isLoading ? "Loading groups…" : "Choose an add-on group…"}
          </option>
          {availableAddonGroups.map((addonGroupOption) => (
            <option key={addonGroupOption.id} value={addonGroupOption.id}>
              {addonGroupOption.name}
              {addonGroupOption.isRequired ? " (required)" : ""}
              {!addonGroupOption.isActive ? " (inactive)" : ""}
            </option>
          ))}
        </Select>
        <Button
          variant="outline"
          disabled={!selectedAddonGroupId}
          onClick={() => {
            onChange([...selectedAddonGroupIds, selectedAddonGroupId]);
            setSelectedAddonGroupId("");
          }}
        >
          <Plus className="size-4" />
          Attach
        </Button>
      </div>
      {selectedAddonGroupIds.length === 0 ? (
        <p className="text-sm text-stone-500">
          No add-on groups. Manage groups on the{" "}
          <Link to="/addons" className="text-brand-700 hover:underline">
            Add-ons page
          </Link>
          .
        </p>
      ) : (
        <ol className="divide-y divide-stone-100 rounded-lg border border-stone-200">
          {selectedAddonGroupIds.map((id, index) => {
            const addonGroupDetails = addonGroupDetailsById.get(id);
            return (
              <li key={id} className="flex items-center gap-3 px-3 py-2">
                <span className="w-5 text-xs text-stone-400 tabular-nums">{index + 1}</span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{addonGroupDetails?.name ?? "Unknown group"}</p>
                  <p className="text-xs text-stone-500">{addonGroupDetails?.rule}</p>
                </div>
                {addonGroupDetails && !addonGroupDetails.isActive && <Badge tone="warning">Inactive</Badge>}
                <div className="flex gap-1">
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    aria-label="Move up"
                    disabled={index === 0}
                    onClick={() => moveAddonGroup(index, index - 1)}
                  >
                    <ArrowUp className="size-4" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    aria-label="Move down"
                    disabled={index === selectedAddonGroupIds.length - 1}
                    onClick={() => moveAddonGroup(index, index + 1)}
                  >
                    <ArrowDown className="size-4" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    aria-label={`Detach ${addonGroupDetails?.name ?? "group"}`}
                    className="text-red-600"
                    onClick={() => onChange(selectedAddonGroupIds.filter((addonGroupId) => addonGroupId !== id))}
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
