import { useCallback, useMemo, useState } from "react";
import { LayoutGrid, List, Plus } from "lucide-react";
import { useNavigate } from "react-router";
import { PageHeader } from "@/components/common/page-header";
import { EmptyState, ErrorState, PageLoader } from "@/components/feedback/states";
import { DataTable, SearchInput } from "@/components/tables";
import { Button, Card, CardBody, SegmentedControl } from "@/components/ui";
import { useListState } from "@/hooks/use-list-state";
import { useAuth } from "@/features/auth";
import { TableSeatingGrid } from "../components/table-seating-grid";
import { FloorDialog, FloorsManagement } from "../components/floors-management";
import { TableDialog } from "../components/table-dialog";
import { tableColumns } from "../components/table-columns";
import { useTableOccupancy, useTables, useToggleTableActive } from "../hooks/use-tables";
import type { Floor, RestaurantTable } from "../types/table.types";

type TablesView = "list" | "floor" | "floors";

export default function TablesPage() {
  const [view, setView] = useState<TablesView>("list");
  const [tableToEdit, setTableToEdit] = useState<RestaurantTable | null>(null);
  const [isTableDialogOpen, setIsTableDialogOpen] = useState(false);
  const [floorToEdit, setFloorToEdit] = useState<Floor | null>(null);
  const [isFloorDialogOpen, setIsFloorDialogOpen] = useState(false);
  const { can } = useAuth();
  const canWrite = can("tables:write");
  const toggleTableActiveMutation = useToggleTableActive();

  const openTableDialog = useCallback(
    (table: RestaurantTable | null) => {
      if (!canWrite) return;
      setTableToEdit(table);
      setIsTableDialogOpen(true);
    },
    [canWrite],
  );
  const openFloorDialog = (floor: Floor | null) => {
    if (!canWrite) return;
    setFloorToEdit(floor);
    setIsFloorDialogOpen(true);
  };
  const columns = useMemo(
    () =>
      tableColumns({
        onEdit: openTableDialog,
        onToggle: (table) => {
          if (canWrite) toggleTableActiveMutation.mutate({ id: table.id, isActive: !table.isActive });
        },
      }).filter((column) => canWrite || column.id !== "actions"),
    [toggleTableActiveMutation, canWrite, openTableDialog],
  );

  return (
    <>
      <PageHeader
        title="Tables"
        description="Seating layout and live occupancy for dine-in orders."
        actions={
          <>
            <SegmentedControl<TablesView>
              ariaLabel="View"
              value={view}
              onChange={setView}
              options={[
                { value: "list", label: "Tables", icon: <List className="size-4" /> },
                { value: "floor", label: "Live layout", icon: <LayoutGrid className="size-4" /> },
                { value: "floors", label: "Floors" },
              ]}
            />
            {canWrite && (
              <Button onClick={() => (view === "floors" ? openFloorDialog(null) : openTableDialog(null))}>
                <Plus className="size-4" />
                {view === "floors" ? "New floor" : "New table"}
              </Button>
            )}
          </>
        }
      />
      {view === "list" ? (
        <TablesList columns={columns} />
      ) : view === "floor" ? (
        <TableOccupancyView />
      ) : (
        <FloorsManagement onEdit={openFloorDialog} />
      )}
      {isTableDialogOpen && canWrite && (
        <TableDialog
          key={tableToEdit?.id ?? "new"}
          open={isTableDialogOpen}
          table={tableToEdit}
          onClose={() => setIsTableDialogOpen(false)}
        />
      )}
      {isFloorDialogOpen && canWrite && (
        <FloorDialog
          key={floorToEdit?.id ?? "new"}
          open={isFloorDialogOpen}
          floor={floorToEdit}
          onClose={() => setIsFloorDialogOpen(false)}
        />
      )}
    </>
  );
}

function TablesList({ columns }: { columns: ReturnType<typeof tableColumns> }) {
  const tableListState = useListState({ sortBy: "sortOrder" });
  const tablesQuery = useTables(tableListState.params);
  return (
    <DataTable
      caption="Tables"
      columns={columns}
      data={tablesQuery.data?.items}
      meta={tablesQuery.data?.meta}
      isLoading={tablesQuery.isLoading}
      isFetching={tablesQuery.isFetching}
      error={tablesQuery.error}
      onRetry={() => void tablesQuery.refetch()}
      sorting={tableListState.sorting}
      onSortingChange={tableListState.setSorting}
      page={tableListState.page}
      onPageChange={tableListState.setPage}
      limit={tableListState.limit}
      onLimitChange={tableListState.setLimit}
      getRowId={(table) => table.id}
      toolbar={({ columnToggle }) => (
        <div className="flex flex-wrap items-center gap-2">
          <SearchInput
            value={tableListState.search}
            onChange={tableListState.setSearch}
            placeholder="Search tables or floors"
          />
          <div className="ml-auto">{columnToggle}</div>
        </div>
      )}
      emptyState={<EmptyState title="No tables" description="Add tables to take dine-in orders." />}
    />
  );
}

function TableOccupancyView() {
  const tableOccupancyQuery = useTableOccupancy({ poll: true });
  const navigate = useNavigate();
  if (tableOccupancyQuery.isLoading) return <PageLoader />;
  if (tableOccupancyQuery.error) return <ErrorState error={tableOccupancyQuery.error} onRetry={() => void tableOccupancyQuery.refetch()} />;
  if (!tableOccupancyQuery.data?.length) return <EmptyState title="No active tables" />;
  return (
    <Card>
      <CardBody>
        <TableSeatingGrid
          tables={tableOccupancyQuery.data}
          onSelect={(table) =>
            table.activeOrder
              ? navigate(`/orders/${table.activeOrder.id}`)
              : navigate("/pos", { state: { tableId: table.id } })
          }
        />
      </CardBody>
    </Card>
  );
}
