import { useMemo, useState } from "react";
import { Plus } from "lucide-react";
import { useNavigate } from "react-router";
import { ConfirmDialog } from "@/components/feedback/confirm-dialog";
import { EmptyState } from "@/components/feedback/states";
import { DataTable, SearchInput } from "@/components/tables";
import { Button } from "@/components/ui";
import { useListState } from "@/hooks/use-list-state";
import { useAddonGroups, useArchiveAddonGroup, useRestoreAddonGroup } from "../hooks/use-addons";
import type { AddonGroup } from "../types/addon.types";
import { addonGroupColumns } from "./addon-group-columns";
import { ArchiveToggle } from "./archive-toggle";

export function AddonGroupsTable() {
  const navigate = useNavigate();
  const list = useListState<{ archived: boolean }>({
    sortBy: "name",
    filters: { archived: false },
  });
  const query = useAddonGroups(list.params);
  const archive = useArchiveAddonGroup();
  const restore = useRestoreAddonGroup();
  const [archiving, setArchiving] = useState<AddonGroup | null>(null);

  const columns = useMemo(
    () =>
      addonGroupColumns({
        onEdit: (g) => navigate(`/addons/groups/${g.id}`),
        onArchive: setArchiving,
        onRestore: (g) => restore.mutate(g.id),
      }),
    [navigate, restore],
  );

  return (
    <>
      <DataTable
        caption="Add-on groups"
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
        getRowId={(g) => g.id}
        onRowClick={(g) => !g.archivedAt && navigate(`/addons/groups/${g.id}`)}
        toolbar={({ columnToggle }) => (
          <div className="flex flex-wrap items-center gap-2">
            <SearchInput
              value={list.search}
              onChange={list.setSearch}
              placeholder="Search groups"
            />
            <ArchiveToggle
              archived={list.filters.archived}
              onChange={(v) => list.setFilter("archived", v)}
            />
            <div className="ml-auto flex gap-2">
              {columnToggle}
              <Button onClick={() => navigate("/addons/groups/new")}>
                <Plus className="size-4" />
                New group
              </Button>
            </div>
          </div>
        )}
        emptyState={
          <EmptyState
            title={list.search ? "No matching groups" : "No add-on groups yet"}
            description="Groups bundle add-ons with selection rules and can be reused across products."
          />
        }
      />
      <ConfirmDialog
        open={Boolean(archiving)}
        title="Archive add-on group?"
        description={
          <>
            “{archiving?.name}” is used by {archiving?.productCount ?? 0} product(s). It will stop
            appearing on the POS for all of them.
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
