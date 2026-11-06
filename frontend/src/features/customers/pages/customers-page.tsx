import { useMemo, useState } from "react";
import { useNavigate } from "react-router";
import { Plus } from "lucide-react";
import { PageHeader } from "@/components/common/page-header";
import { EmptyState } from "@/components/feedback/states";
import { DataTable, SearchInput } from "@/components/tables";
import { Button } from "@/components/ui";
import { useAuth } from "@/features/auth";
import { useListState } from "@/hooks/use-list-state";
import { customerColumns } from "../components/customer-columns";
import { CustomerDialog } from "../components/customer-dialog";
import { useCustomers } from "../hooks/use-customers";
import type { Customer } from "../types/customer.types";

export default function CustomersPage() {
  const navigate = useNavigate();
  const { can } = useAuth();
  const canWrite = can("customers:write");
  const list = useListState({ sortBy: "name" });
  const query = useCustomers(list.params);
  const [editing, setEditing] = useState<Customer | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);

  const columns = useMemo(
    () =>
      customerColumns({
        onView: (c) => navigate(`/customers/${c.id}`),
        onEdit: canWrite
          ? (c) => {
              setEditing(c);
              setDialogOpen(true);
            }
          : undefined,
      }),
    [navigate, canWrite],
  );

  const openCreate = () => {
    setEditing(null);
    setDialogOpen(true);
  };

  return (
    <>
      <PageHeader
        title="Customers"
        description="Regulars and delivery contacts."
        actions={
          canWrite && (
            <Button onClick={openCreate}>
              <Plus className="size-4" />
              New customer
            </Button>
          )
        }
      />
      <DataTable
        caption="Customers"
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
        getRowId={(c) => c.id}
        onRowClick={(c) => navigate(`/customers/${c.id}`)}
        toolbar={({ columnToggle }) => (
          <div className="flex flex-wrap items-center gap-2">
            <SearchInput
              value={list.search}
              onChange={list.setSearch}
              placeholder="Search name, phone or email"
            />
            <div className="ml-auto">{columnToggle}</div>
          </div>
        )}
        emptyState={
          <EmptyState
            title={list.search ? "No matching customers" : "No customers yet"}
            description={
              list.search ? "Try a different search." : "Customers are added from the POS or here."
            }
          />
        }
      />
      <CustomerDialog open={dialogOpen} customer={editing} onClose={() => setDialogOpen(false)} />
    </>
  );
}
