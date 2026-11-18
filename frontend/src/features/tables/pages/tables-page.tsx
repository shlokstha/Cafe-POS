import { useCallback, useMemo, useState } from "react";
import { LayoutGrid, List, Plus } from "lucide-react";
import { useNavigate } from "react-router";
import { PageHeader } from "@/components/common/page-header";
import { EmptyState, ErrorState, PageLoader } from "@/components/feedback/states";
import { DataTable, SearchInput } from "@/components/tables";
import { Button, Card, CardBody, SegmentedControl } from "@/components/ui";
import { useListState } from "@/hooks/use-list-state";
import { useAuth } from "@/features/auth";
import { FloorGrid } from "../components/floor-grid";
import { FloorDialog, FloorsManagement } from "../components/floors-management";
import { TableDialog } from "../components/table-dialog";
import { tableColumns } from "../components/table-columns";
import { useFloor, useTables, useToggleTableActive } from "../hooks/use-tables";
import type { Floor, RestaurantTable } from "../types/table.types";

type View = "list" | "floor" | "floors";

export default function TablesPage() {
  const [view, setView] = useState<View>("list");
  const [editing, setEditing] = useState<RestaurantTable | null>(null);
  const [open, setOpen] = useState(false);
  const [editingFloor, setEditingFloor] = useState<Floor | null>(null);
  const [floorOpen, setFloorOpen] = useState(false);
  const { can } = useAuth();
  const canWrite = can("tables:write");
  const toggle = useToggleTableActive();

  const edit = useCallback(
    (t: RestaurantTable | null) => {
      if (!canWrite) return;
      setEditing(t);
      setOpen(true);
    },
    [canWrite],
  );
  const editFloor = (floor: Floor | null) => {
    if (!canWrite) return;
    setEditingFloor(floor);
    setFloorOpen(true);
  };
  const columns = useMemo(
    () =>
      tableColumns({
        onEdit: edit,
        onToggle: (t) => {
          if (canWrite) toggle.mutate({ id: t.id, isActive: !t.isActive });
        },
      }).filter((column) => canWrite || column.id !== "actions"),
    [toggle, canWrite, edit],
  );

  return (
    <>
      <PageHeader
        title="Tables"
        description="Seating layout and live occupancy for dine-in orders."
        actions={
          <>
            <SegmentedControl<View>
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
              <Button onClick={() => (view === "floors" ? editFloor(null) : edit(null))}>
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
        <FloorView />
      ) : (
        <FloorsManagement onEdit={editFloor} />
      )}
      {open && canWrite && (
        <TableDialog
          key={editing?.id ?? "new"}
          open={open}
          table={editing}
          onClose={() => setOpen(false)}
        />
      )}
      {floorOpen && canWrite && (
        <FloorDialog
          key={editingFloor?.id ?? "new"}
          open={floorOpen}
          floor={editingFloor}
          onClose={() => setFloorOpen(false)}
        />
      )}
    </>
  );
}

function TablesList({ columns }: { columns: ReturnType<typeof tableColumns> }) {
  const list = useListState({ sortBy: "sortOrder" });
  const query = useTables(list.params);
  return (
    <DataTable
      caption="Tables"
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
      getRowId={(t) => t.id}
      toolbar={({ columnToggle }) => (
        <div className="flex flex-wrap items-center gap-2">
          <SearchInput
            value={list.search}
            onChange={list.setSearch}
            placeholder="Search tables or floors"
          />
          <div className="ml-auto">{columnToggle}</div>
        </div>
      )}
      emptyState={<EmptyState title="No tables" description="Add tables to take dine-in orders." />}
    />
  );
}

function FloorView() {
  const floor = useFloor({ poll: true });
  const navigate = useNavigate();
  if (floor.isLoading) return <PageLoader />;
  if (floor.error) return <ErrorState error={floor.error} onRetry={() => void floor.refetch()} />;
  if (!floor.data?.length) return <EmptyState title="No active tables" />;
  return (
    <Card>
      <CardBody>
        <FloorGrid
          tables={floor.data}
          onSelect={(t) =>
            t.activeOrder
              ? navigate(`/orders/${t.activeOrder.id}`)
              : navigate("/pos", { state: { tableId: t.id } })
          }
        />
      </CardBody>
    </Card>
  );
}
