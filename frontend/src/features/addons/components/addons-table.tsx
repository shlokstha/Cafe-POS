import { useMemo, useState } from "react";
import { Plus } from "lucide-react";
import { ConfirmDialog } from "@/components/feedback/confirm-dialog";
import { EmptyState } from "@/components/feedback/states";
import { DataTable, SearchInput } from "@/components/tables";
import { Button } from "@/components/ui";
import { useFormatters } from "@/features/settings";
import { useListState } from "@/hooks/use-list-state";
import { useAddons, useArchiveAddon, useRestoreAddon } from "../hooks/use-addons";
import type { Addon } from "../types/addon.types";
import { addonColumns } from "./addon-columns";
import { AddonDialog } from "./addon-dialog";
import { ArchiveToggle } from "./archive-toggle";

export function AddonsTable() {
  const { money } = useFormatters();
  const addonListState = useListState<{ archived: boolean }>({
    sortBy: "name",
    filters: { archived: false },
  });
  const addonsQuery = useAddons(addonListState.params);
  const archiveAddonMutation = useArchiveAddon();
  const restoreAddonMutation = useRestoreAddon();
  const [isAddonDialogOpen, setAddonDialogOpen] = useState(false);
  const [editingAddon, setEditingAddon] = useState<Addon | null>(null);
  const [addonToArchive, setAddonToArchive] = useState<Addon | null>(null);

  const columns = useMemo(
    () =>
      addonColumns({
        money,
        onEdit: (addon) => {
          setEditingAddon(addon);
          setAddonDialogOpen(true);
        },
        onArchive: setAddonToArchive,
        onRestore: (addon) => restoreAddonMutation.mutate(addon.id),
      }),
    [money, restoreAddonMutation],
  );

  const openCreate = () => {
    setEditingAddon(null);
    setAddonDialogOpen(true);
  };

  return (
    <>
      <DataTable
        caption="Add-ons"
        columns={columns}
        data={addonsQuery.data?.items}
        meta={addonsQuery.data?.meta}
        isLoading={addonsQuery.isLoading}
        isFetching={addonsQuery.isFetching}
        error={addonsQuery.error}
        onRetry={() => void addonsQuery.refetch()}
        sorting={addonListState.sorting}
        onSortingChange={addonListState.setSorting}
        page={addonListState.page}
        onPageChange={addonListState.setPage}
        limit={addonListState.limit}
        onLimitChange={addonListState.setLimit}
        getRowId={(addon) => addon.id}
        toolbar={({ columnToggle }) => (
          <div className="flex flex-wrap items-center gap-2">
            <SearchInput
              value={addonListState.search}
              onChange={addonListState.setSearch}
              placeholder="Search add-ons"
            />
            <ArchiveToggle
              archived={addonListState.filters.archived}
              onChange={(isEnabled) => addonListState.setFilter("archived", isEnabled)}
            />
            <div className="ml-auto flex gap-2">
              {columnToggle}
              <Button onClick={openCreate}>
                <Plus className="size-4" />
                New add-on
              </Button>
            </div>
          </div>
        )}
        emptyState={
          <EmptyState
            title={addonListState.search ? "No matching add-ons" : "No add-ons yet"}
            description="Add-ons are extras such as milk choices or syrups."
          />
        }
      />
      <AddonDialog open={isAddonDialogOpen} addon={editingAddon} onClose={() => setAddonDialogOpen(false)} />
      <ConfirmDialog
        open={Boolean(addonToArchive)}
        title="Archive add-on?"
        description={
          <>
            “{addonToArchive?.name}” will no longer be offered in any group. Past orders keep their
            recorded price.
          </>
        }
        confirmLabel="Archive"
        loading={archiveAddonMutation.isPending}
        onClose={() => setAddonToArchive(null)}
        onConfirm={() =>
          addonToArchive && archiveAddonMutation.mutate(addonToArchive.id, { onSettled: () => setAddonToArchive(null) })
        }
      />
    </>
  );
}
