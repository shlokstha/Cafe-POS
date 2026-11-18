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

type StaffFilters = { role?: Role; isActive?: boolean };

export default function StaffPage() {
  const { user, can } = useAuth();
  const { timeZone } = useFormatters();
  const canManageStaff = can("staff:manage");
  const staffListState = useListState<StaffFilters>({ sortBy: "name", filters: {} });
  const staffQuery = useStaff(staffListState.params);
  const updateStaffMutation = useUpdateStaff();

  const [editingStaff, setEditingStaff] = useState<StaffMember | null>(null);
  const [isStaffDialogOpen, setStaffDialogOpen] = useState(false);
  const [staffMemberForPasswordReset, setStaffMemberForPasswordReset] = useState<StaffMember | null>(null);
  const [staffMemberForStatusChange, setStaffMemberForStatusChange] = useState<StaffMember | null>(null);

  const columns = useMemo(
    () =>
      staffColumns({
        canManageRow: (staffMember) => canManageStaff && canManage(user?.role, staffMember.role),
        currentUserId: user?.id,
        timeZone,
        onEdit: (staffMember) => {
          setEditingStaff(staffMember);
          setStaffDialogOpen(true);
        },
        onResetPassword: setStaffMemberForPasswordReset,
        onToggleActive: setStaffMemberForStatusChange,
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
                setEditingStaff(null);
                setStaffDialogOpen(true);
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
        data={staffQuery.data?.items}
        meta={staffQuery.data?.meta}
        isLoading={staffQuery.isLoading}
        isFetching={staffQuery.isFetching}
        error={staffQuery.error}
        onRetry={() => void staffQuery.refetch()}
        sorting={staffListState.sorting}
        onSortingChange={staffListState.setSorting}
        page={staffListState.page}
        onPageChange={staffListState.setPage}
        limit={staffListState.limit}
        onLimitChange={staffListState.setLimit}
        getRowId={(staffMember) => staffMember.id}
        toolbar={({ columnToggle }) => (
          <div className="flex flex-wrap items-center gap-2">
            <SearchInput
              value={staffListState.search}
              onChange={staffListState.setSearch}
              placeholder="Search name or email"
            />
            <Select
              aria-label="Role"
              className="w-36"
              value={staffListState.filters.role ?? ""}
              onChange={(event) =>
                staffListState.setFilter("role", (event.target.value || undefined) as Role | undefined)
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
              value={staffListState.filters.isActive === undefined ? "" : String(staffListState.filters.isActive)}
              onChange={(event) =>
                staffListState.setFilter(
                  "isActive",
                  event.target.value === "" ? undefined : event.target.value === "true",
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
      <StaffDialog open={isStaffDialogOpen} member={editingStaff} onClose={() => setStaffDialogOpen(false)} />
      <ResetPasswordDialog member={staffMemberForPasswordReset} onClose={() => setStaffMemberForPasswordReset(null)} />
      <ConfirmDialog
        open={Boolean(staffMemberForStatusChange)}
        title={staffMemberForStatusChange?.isActive ? "Deactivate account?" : "Activate account?"}
        description={
          staffMemberForStatusChange?.isActive
            ? `${staffMemberForStatusChange.name} will be signed out and can no longer sign in.`
            : `${staffMemberForStatusChange?.name} will be able to sign in again.`
        }
        confirmLabel={staffMemberForStatusChange?.isActive ? "Deactivate" : "Activate"}
        tone={staffMemberForStatusChange?.isActive ? "danger" : "primary"}
        loading={updateStaffMutation.isPending}
        onClose={() => setStaffMemberForStatusChange(null)}
        onConfirm={() =>
          staffMemberForStatusChange &&
          updateStaffMutation.mutate(
            { id: staffMemberForStatusChange.id, body: { isActive: !staffMemberForStatusChange.isActive } },
            { onSettled: () => setStaffMemberForStatusChange(null), onError: (err) => toast.error(err.message) },
          )
        }
      />
    </>
  );
}
