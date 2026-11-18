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
  const customerListState = useListState({ sortBy: "name" });
  const customersQuery = useCustomers(customerListState.params);
  const [editingCustomer, setEditingCustomer] = useState<Customer | null>(null);
  const [isCustomerDialogOpen, setCustomerDialogOpen] = useState(false);

  const columns = useMemo(
    () =>
      customerColumns({
        onView: (customer) => navigate(`/customers/${customer.id}`),
        onEdit: canWrite
          ? (customer) => {
              setEditingCustomer(customer);
              setCustomerDialogOpen(true);
            }
          : undefined,
      }),
    [navigate, canWrite],
  );

  const openCreate = () => {
    setEditingCustomer(null);
    setCustomerDialogOpen(true);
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
        data={customersQuery.data?.items}
        meta={customersQuery.data?.meta}
        isLoading={customersQuery.isLoading}
        isFetching={customersQuery.isFetching}
        error={customersQuery.error}
        onRetry={() => void customersQuery.refetch()}
        sorting={customerListState.sorting}
        onSortingChange={customerListState.setSorting}
        page={customerListState.page}
        onPageChange={customerListState.setPage}
        limit={customerListState.limit}
        onLimitChange={customerListState.setLimit}
        getRowId={(customer) => customer.id}
        onRowClick={(customer) => navigate(`/customers/${customer.id}`)}
        toolbar={({ columnToggle }) => (
          <div className="flex flex-wrap items-center gap-2">
            <SearchInput
              value={customerListState.search}
              onChange={customerListState.setSearch}
              placeholder="Search name, phone or email"
            />
            <div className="ml-auto">{columnToggle}</div>
          </div>
        )}
        emptyState={
          <EmptyState
            title={customerListState.search ? "No matching customers" : "No customers yet"}
            description={
              customerListState.search ? "Try a different search." : "Customers are added from the POS or here."
            }
          />
        }
      />
      <CustomerDialog open={isCustomerDialogOpen} customer={editingCustomer} onClose={() => setCustomerDialogOpen(false)} />
    </>
  );
}
