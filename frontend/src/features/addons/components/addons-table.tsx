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
  const list = useListState<{ archived: boolean }>({
    sortBy: "name",
    filters: { archived: false },
  });
  const query = useAddons(list.params);
  const archive = useArchiveAddon();
  const restore = useRestoreAddon();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<Addon | null>(null);
  const [archiving, setArchiving] = useState<Addon | null>(null);

  const columns = useMemo(
    () =>
      addonColumns({
        money,
        onEdit: (a) => {
          setEditing(a);
          setDialogOpen(true);
        },
        onArchive: setArchiving,
        onRestore: (a) => restore.mutate(a.id),
      }),
    [money, restore],
  );

  const openCreate = () => {
    setEditing(null);
    setDialogOpen(true);
  };

  return (
    <>
      <DataTable
        caption="Add-ons"
        columns={columns}
        data={query.data?.items}
        meta={query.data?.meta}
        isLoading={query.isLoading}
        isFetching={query.isFetching}
        error={query.error}
        onRetry={() => void query.refetch()}
        sorting={list.sorting}
        onSortingChange={list.setSorting}
        page={list.page}
        onPageChange={list.setPage}
        limit={list.limit}
        onLimitChange={list.setLimit}
        getRowId={(a) => a.id}
        toolbar={({ columnToggle }) => (
          <div className="flex flex-wrap items-center gap-2">
            <SearchInput
              value={list.search}
              onChange={list.setSearch}
              placeholder="Search add-ons"
            />
            <ArchiveToggle
              archived={list.filters.archived}
              onChange={(v) => list.setFilter("archived", v)}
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
            title={list.search ? "No matching add-ons" : "No add-ons yet"}
            description="Add-ons are extras such as milk choices or syrups."
          />
        }
      />
      <AddonDialog open={dialogOpen} addon={editing} onClose={() => setDialogOpen(false)} />
      <ConfirmDialog
        open={Boolean(archiving)}
        title="Archive add-on?"
        description={
          <>
            “{archiving?.name}” will no longer be offered in any group. Past orders keep their
            recorded price.
          </>
        }
        confirmLabel="Archive"
        loading={archive.isPending}
        onClose={() => setArchiving(null)}
        onConfirm={() =>
          archiving && archive.mutate(archiving.id, { onSettled: () => setArchiving(null) })
        }
      />
    </>
  );
}
