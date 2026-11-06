import { useMemo, useState } from "react";
import { Plus } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/common/page-header";
import { ConfirmDialog } from "@/components/feedback/confirm-dialog";
import { EmptyState } from "@/components/feedback/states";
import { DataTable, SearchInput } from "@/components/tables";
import { Button, Select } from "@/components/ui";
import { useAuth } from "@/features/auth";
import { useFormatters } from "@/features/settings";
import { useListState } from "@/hooks/use-list-state";
import { ROLE_LABEL } from "@/lib/format";
import type { Role } from "@/types/api";
import { ResetPasswordDialog } from "../components/reset-password-dialog";
import { staffColumns } from "../components/staff-columns";
import { StaffDialog } from "../components/staff-dialog";
import { canManage } from "../components/staff-permissions";
import { useStaff, useUpdateStaff } from "../hooks/use-staff";
import type { StaffMember } from "../types/staff.types";

type Filters = { role?: Role; isActive?: boolean };

export default function StaffPage() {
  const { user, can } = useAuth();
  const { timeZone } = useFormatters();
  const canManageStaff = can("staff:manage");
  const list = useListState<Filters>({ sortBy: "name", filters: {} });
  const query = useStaff(list.params);
  const update = useUpdateStaff();

  const [editing, setEditing] = useState<StaffMember | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [resetting, setResetting] = useState<StaffMember | null>(null);
  const [toggling, setToggling] = useState<StaffMember | null>(null);

  const columns = useMemo(
    () =>
      staffColumns({
        canManageRow: (m) => canManageStaff && canManage(user?.role, m.role),
        currentUserId: user?.id,
        timeZone,
        onEdit: (m) => {
          setEditing(m);
          setDialogOpen(true);
        },
        onResetPassword: setResetting,
        onToggleActive: setToggling,
      }),
    [canManageStaff, user, timeZone],
  );

  return (
    <>
      <PageHeader
        title="Staff"
        description="Owners manage everyone; managers can manage cashier accounts."
        actions={
          canManageStaff && (
            <Button
              onClick={() => {
                setEditing(null);
                setDialogOpen(true);
              }}
            >
              <Plus className="size-4" />
              Add staff
            </Button>
          )
        }
      />
      <DataTable
        caption="Staff"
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
        getRowId={(m) => m.id}
        toolbar={({ columnToggle }) => (
          <div className="flex flex-wrap items-center gap-2">
            <SearchInput
              value={list.search}
              onChange={list.setSearch}
              placeholder="Search name or email"
            />
            <Select
              aria-label="Role"
              className="w-36"
              value={list.filters.role ?? ""}
              onChange={(e) =>
                list.setFilter("role", (e.target.value || undefined) as Role | undefined)
              }
            >
              <option value="">All roles</option>
              {Object.entries(ROLE_LABEL).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </Select>
            <Select
              aria-label="Status"
              className="w-36"
              value={list.filters.isActive === undefined ? "" : String(list.filters.isActive)}
              onChange={(e) =>
                list.setFilter(
                  "isActive",
                  e.target.value === "" ? undefined : e.target.value === "true",
                )
              }
            >
              <option value="">Any status</option>
              <option value="true">Active</option>
              <option value="false">Inactive</option>
            </Select>
            <div className="ml-auto">{columnToggle}</div>
          </div>
        )}
        emptyState={<EmptyState title="No staff found" />}
      />
      <StaffDialog open={dialogOpen} member={editing} onClose={() => setDialogOpen(false)} />
      <ResetPasswordDialog member={resetting} onClose={() => setResetting(null)} />
      <ConfirmDialog
        open={Boolean(toggling)}
        title={toggling?.isActive ? "Deactivate account?" : "Activate account?"}
        description={
          toggling?.isActive
            ? `${toggling.name} will be signed out and can no longer sign in.`
            : `${toggling?.name} will be able to sign in again.`
        }
        confirmLabel={toggling?.isActive ? "Deactivate" : "Activate"}
        tone={toggling?.isActive ? "danger" : "primary"}
        loading={update.isPending}
        onClose={() => setToggling(null)}
        onConfirm={() =>
          toggling &&
          update.mutate(
            { id: toggling.id, body: { isActive: !toggling.isActive } },
            { onSettled: () => setToggling(null), onError: (err) => toast.error(err.message) },
          )
        }
      />
    </>
  );
}
