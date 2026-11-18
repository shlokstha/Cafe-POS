import { useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { ActiveBadge } from "@/components/common/status-badges";
import { ConfirmDialog } from "@/components/feedback/confirm-dialog";
import { EmptyState, ErrorState, PageLoader } from "@/components/feedback/states";
import { FormField, applyServerErrors } from "@/components/forms";
import { Button, Card, CardBody, Dialog, Input, Switch } from "@/components/ui";
import { useAuth } from "@/features/auth";
import { useFloors, useSaveFloor } from "../hooks/use-tables";
import { floorSchema, type FloorFormValues } from "../schemas/table-schema";
import type { Floor } from "../types/table.types";

export function FloorsManagement({ onEdit }: { onEdit: (floor: Floor) => void }) {
  const floorsQuery = useFloors();
  const saveFloorMutation = useSaveFloor();
  const { can } = useAuth();
  const canManageFloors = can("tables:write");
  const [floorToDeactivate, setFloorToDeactivate] = useState<Floor | null>(null);

  const toggleFloorActive = (floor: Floor) => {
    if (!canManageFloors) return;
    saveFloorMutation.mutate(
      { id: floor.id, body: { isActive: !floor.isActive } },
      {
        onSuccess: () => setFloorToDeactivate(null),
      },
    );
  };

  if (floorsQuery.isLoading) return <PageLoader />;
  if (floorsQuery.error) return <ErrorState error={floorsQuery.error} onRetry={() => void floorsQuery.refetch()} />;
  if (!floorsQuery.data?.length)
    return <EmptyState title="No floors" description="Create floors to organize tables by area." />;

  return (
    <>
      <p className="mb-4 text-sm text-stone-500">
        Deactivating a floor hides its tables from the POS without changing each table’s active
        status. Floors with open or held orders cannot be deactivated.
      </p>
      {saveFloorMutation.error && !floorToDeactivate && (
        <p role="alert" className="mb-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
          {saveFloorMutation.error.message}
        </p>
      )}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {floorsQuery.data.map((floor) => (
          <Card key={floor.id}>
            <CardBody className="space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h2 className="font-semibold break-words text-stone-900">{floor.name}</h2>
                  <p className="mt-1 text-sm text-stone-500">
                    {floor.tableCount} {floor.tableCount === 1 ? "table" : "tables"} · Order{" "}
                    {floor.sortOrder}
                  </p>
                </div>
                <ActiveBadge active={floor.isActive} />
              </div>
              {canManageFloors && (
                <div className="flex flex-wrap gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={saveFloorMutation.isPending}
                    onClick={() => onEdit(floor)}
                  >
                    Edit
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={saveFloorMutation.isPending}
                    onClick={() => {
                      saveFloorMutation.reset();
                      if (floor.isActive) setFloorToDeactivate(floor);
                      else toggleFloorActive(floor);
                    }}
                  >
                    {floor.isActive ? "Deactivate" : "Activate"}
                  </Button>
                </div>
              )}
            </CardBody>
          </Card>
        ))}
      </div>
      <ConfirmDialog
        open={!!floorToDeactivate && canManageFloors}
        title={`Deactivate ${floorToDeactivate?.name ?? "floor"}?`}
        description="All tables on this floor will be hidden from the POS. Their individual active settings will be preserved. Resolve any open or held orders first."
        confirmLabel="Deactivate floor"
        loading={saveFloorMutation.isPending}
        onConfirm={() => {
          if (floorToDeactivate) toggleFloorActive(floorToDeactivate);
        }}
        onClose={() => {
          if (!saveFloorMutation.isPending) {
            setFloorToDeactivate(null);
            saveFloorMutation.reset();
          }
        }}
      >
        {saveFloorMutation.error && (
          <p role="alert" className="text-sm text-red-700">
            {saveFloorMutation.error.message}
          </p>
        )}
      </ConfirmDialog>
    </>
  );
}

export function FloorDialog({
  open,
  floor,
  onClose,
}: {
  open: boolean;
  floor: Floor | null;
  onClose: () => void;
}) {
  const saveFloorMutation = useSaveFloor();
  const { can } = useAuth();
  const canManageFloors = can("tables:write");
  const floorForm = useForm<FloorFormValues>({
    resolver: zodResolver(floorSchema),
    values: {
      name: floor?.name ?? "",
      sortOrder: floor?.sortOrder ?? 0,
      isActive: floor?.isActive ?? true,
    },
  });
  const { errors } = floorForm.formState;
  const saveFloor = floorForm.handleSubmit((values) => {
    if (!canManageFloors) return;
    saveFloorMutation.mutate(
      floor
        ? { id: floor.id, body: { name: values.name, sortOrder: values.sortOrder } }
        : { body: values },
      {
        onSuccess: onClose,
        onError: (error) => {
          if (!applyServerErrors(error, floorForm.setError))
            floorForm.setError("root", { message: error.message });
        },
      },
    );
  });

  return (
    <Dialog
      open={open && canManageFloors}
      title={floor ? `Edit floor ${floor.name}` : "New floor"}
      onClose={onClose}
      size="sm"
      dismissible={!saveFloorMutation.isPending}
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={saveFloorMutation.isPending}>
            Cancel
          </Button>
          <Button type="submit" form="floor-form" loading={saveFloorMutation.isPending} disabled={!canManageFloors}>
            {floor ? "Save" : "Create floor"}
          </Button>
        </>
      }
    >
      <form id="floor-form" onSubmit={saveFloor} className="space-y-4" noValidate>
        {errors.root && (
          <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
            {errors.root.message}
          </p>
        )}
        <FormField label="Floor name" error={errors.name?.message} required>
          <Input autoFocus maxLength={60} placeholder="e.g. Terrace" {...floorForm.register("name")} />
        </FormField>
        <FormField label="Sort order" error={errors.sortOrder?.message}>
          <Input
            type="number"
            min={0}
            max={10000}
            step={1}
            {...floorForm.register("sortOrder", { valueAsNumber: true })}
          />
        </FormField>
        {floor ? (
          <p className="text-sm text-stone-500">
            Use {floor.isActive ? "Deactivate" : "Activate"} in the Floors view to change this
            floor’s status.
          </p>
        ) : (
          <Controller
            control={floorForm.control}
            name="isActive"
            render={({ field }) => (
              <Switch
                id="floor-active"
                checked={field.value}
                onCheckedChange={field.onChange}
                label="Active"
                description="Inactive floors and their tables are hidden from the POS"
              />
            )}
          />
        )}
      </form>
    </Dialog>
  );
}
