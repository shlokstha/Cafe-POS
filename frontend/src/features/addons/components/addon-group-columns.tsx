import type { ColumnDef } from "@tanstack/react-table";
import { Archive, ArchiveRestore, Pencil } from "lucide-react";
import { ActiveBadge } from "@/components/common/status-badges";
import { RowActions } from "@/components/tables";
import { Badge } from "@/components/ui";
import type { AddonGroup } from "../types/addon.types";
import { shortRule } from "../utils/rule-summary";

interface AddonGroupColumnsOptions {
  onEdit: (addonGroup: AddonGroup) => void;
  onArchive: (addonGroup: AddonGroup) => void;
  onRestore: (addonGroup: AddonGroup) => void;
}

export function addonGroupColumns({
  onEdit,
  onArchive,
  onRestore,
}: AddonGroupColumnsOptions): ColumnDef<AddonGroup, unknown>[] {
  return [
    {
      id: "name",
      header: "Group",
      enableSorting: true,
      enableHiding: false,
      cell: ({ row }) => (
        <div>
          <p className="font-medium text-stone-900">{row.original.name}</p>
          <p className="max-w-xs truncate text-xs text-stone-500">
            {row.original.items.map((addonItem) => addonItem.name).join(", ") || "No add-ons"}
          </p>
        </div>
      ),
    },
    {
      id: "rule",
      header: "Selection",
      cell: ({ row }) => (
        <Badge tone={row.original.isRequired ? "brand" : "neutral"}>
          {shortRule(row.original)}
        </Badge>
      ),
    },
    { id: "items", header: "Add-ons", cell: ({ row }) => row.original.items.length },
    { id: "productCount", header: "Products", cell: ({ row }) => row.original.productCount },
    {
      id: "status",
      header: "Status",
      cell: ({ row }) => (
        <ActiveBadge active={row.original.isActive} archived={Boolean(row.original.archivedAt)} />
      ),
    },
    {
      id: "actions",
      header: "",
      enableHiding: false,
      cell: ({ row }) => {
        const addonGroup = row.original;
        const archived = Boolean(addonGroup.archivedAt);
        return (
          <RowActions
            items={[
              {
                label: "Edit",
                icon: <Pencil className="size-4" />,
                onSelect: () => onEdit(addonGroup),
                hidden: archived,
              },
              {
                label: "Archive",
                icon: <Archive className="size-4" />,
                onSelect: () => onArchive(addonGroup),
                danger: true,
                hidden: archived,
              },
              {
                label: "Restore",
                icon: <ArchiveRestore className="size-4" />,
                onSelect: () => onRestore(addonGroup),
                hidden: !archived,
              },
            ]}
          />
        );
      },
    },
  ];
}
