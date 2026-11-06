import { useMemo, useState } from "react";
import { LayoutGrid, List, Plus } from "lucide-react";
import { useNavigate } from "react-router";
import { PageHeader } from "@/components/common/page-header";
import { EmptyState, ErrorState, PageLoader } from "@/components/feedback/states";
import { DataTable, SearchInput } from "@/components/tables";
import { Button, Card, CardBody, SegmentedControl } from "@/components/ui";
import { useListState } from "@/hooks/use-list-state";
import { FloorGrid } from "../components/floor-grid";
import { TableDialog } from "../components/table-dialog";
import { tableColumns } from "../components/table-columns";
import { useFloor, useTables, useToggleTableActive } from "../hooks/use-tables";
import type { RestaurantTable } from "../types/table.types";

type View = "list" | "floor";

export default function TablesPage() {
  const [view, setView] = useState<View>("list");
  const [editing, setEditing] = useState<RestaurantTable | null>(null);
  const [open, setOpen] = useState(false);
  const toggle = useToggleTableActive();

  const edit = (t: RestaurantTable | null) => {
    setEditing(t);
    setOpen(true);
  };
  const columns = useMemo(
    () =>
      tableColumns({
        onEdit: edit,
        onToggle: (t) => toggle.mutate({ id: t.id, isActive: !t.isActive }),
      }),
    [toggle],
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
                { value: "list", label: "List", icon: <List className="size-4" /> },
                { value: "floor", label: "Floor", icon: <LayoutGrid className="size-4" /> },
              ]}
            />
            <Button onClick={() => edit(null)}>
              <Plus className="size-4" />
              New table
            </Button>
          </>
        }
      />
      {view === "list" ? <TablesList columns={columns} /> : <FloorView />}
      <TableDialog open={open} table={editing} onClose={() => setOpen(false)} />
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
            placeholder="Search tables or sections"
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
