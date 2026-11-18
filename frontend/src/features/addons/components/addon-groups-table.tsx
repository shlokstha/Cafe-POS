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
  const addonGroupListState = useListState<{ archived: boolean }>({
    sortBy: "name",
    filters: { archived: false },
  });
  const addonGroupsQuery = useAddonGroups(addonGroupListState.params);
  const archiveAddonGroupMutation = useArchiveAddonGroup();
  const restoreAddonGroupMutation = useRestoreAddonGroup();
  const [addonGroupToArchive, setAddonGroupToArchive] = useState<AddonGroup | null>(null);

  const columns = useMemo(
    () =>
      addonGroupColumns({
        onEdit: (addonGroup) => navigate(`/addons/groups/${addonGroup.id}`),
        onArchive: setAddonGroupToArchive,
        onRestore: (addonGroup) => restoreAddonGroupMutation.mutate(addonGroup.id),
      }),
    [navigate, restoreAddonGroupMutation],
  );

  return (
    <>
      <DataTable
        caption="Add-on groups"
        columns={columns}
        data={addonGroupsQuery.data?.items}
        meta={addonGroupsQuery.data?.meta}
        isLoading={addonGroupsQuery.isLoading}
        isFetching={addonGroupsQuery.isFetching}
        error={addonGroupsQuery.error}
        onRetry={() => void addonGroupsQuery.refetch()}
        sorting={addonGroupListState.sorting}
        onSortingChange={addonGroupListState.setSorting}
        page={addonGroupListState.page}
        onPageChange={addonGroupListState.setPage}
        limit={addonGroupListState.limit}
        onLimitChange={addonGroupListState.setLimit}
        getRowId={(addonGroup) => addonGroup.id}
        onRowClick={(addonGroup) => !addonGroup.archivedAt && navigate(`/addons/groups/${addonGroup.id}`)}
        toolbar={({ columnToggle }) => (
          <div className="flex flex-wrap items-center gap-2">
            <SearchInput
              value={addonGroupListState.search}
              onChange={addonGroupListState.setSearch}
              placeholder="Search groups"
            />
            <ArchiveToggle
              archived={addonGroupListState.filters.archived}
              onChange={(isEnabled) => addonGroupListState.setFilter("archived", isEnabled)}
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
            title={addonGroupListState.search ? "No matching groups" : "No add-on groups yet"}
            description="Groups bundle add-ons with selection rules and can be reused across products."
          />
        }
      />
      <ConfirmDialog
        open={Boolean(addonGroupToArchive)}
        title="Archive add-on group?"
        description={
          <>
            “{addonGroupToArchive?.name}” is used by {addonGroupToArchive?.productCount ?? 0} product(s). It will stop
            appearing on the POS for all of them.
          </>
        }
        confirmLabel="Archive"
        loading={archiveAddonGroupMutation.isPending}
        onClose={() => setAddonGroupToArchive(null)}
        onConfirm={() =>
          addonGroupToArchive && archiveAddonGroupMutation.mutate(addonGroupToArchive.id, { onSettled: () => setAddonGroupToArchive(null) })
        }
      />
    </>
  );
}
