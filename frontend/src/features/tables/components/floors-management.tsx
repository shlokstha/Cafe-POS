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
  const query = useFloors();
  const save = useSaveFloor();
  const { can } = useAuth();
  const canWrite = can("tables:write");
  const [deactivating, setDeactivating] = useState<Floor | null>(null);

  const toggle = (floor: Floor) => {
    if (!canWrite) return;
    save.mutate(
      { id: floor.id, body: { isActive: !floor.isActive } },
      {
        onSuccess: () => setDeactivating(null),
      },
    );
  };

  if (query.isLoading) return <PageLoader />;
  if (query.error) return <ErrorState error={query.error} onRetry={() => void query.refetch()} />;
  if (!query.data?.length)
    return <EmptyState title="No floors" description="Create floors to organize tables by area." />;

  return (
    <>
      <p className="mb-4 text-sm text-stone-500">
        Deactivating a floor hides its tables from the POS without changing each table’s active
        status. Floors with open or held orders cannot be deactivated.
      </p>
      {save.error && !deactivating && (
        <p role="alert" className="mb-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
          {save.error.message}
        </p>
      )}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {query.data.map((floor) => (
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
              {canWrite && (
                <div className="flex flex-wrap gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={save.isPending}
                    onClick={() => onEdit(floor)}
                  >
                    Edit
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={save.isPending}
                    onClick={() => {
                      save.reset();
                      if (floor.isActive) setDeactivating(floor);
                      else toggle(floor);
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
        open={!!deactivating && canWrite}
        title={`Deactivate ${deactivating?.name ?? "floor"}?`}
        description="All tables on this floor will be hidden from the POS. Their individual active settings will be preserved. Resolve any open or held orders first."
        confirmLabel="Deactivate floor"
        loading={save.isPending}
        onConfirm={() => {
          if (deactivating) toggle(deactivating);
        }}
        onClose={() => {
          if (!save.isPending) {
            setDeactivating(null);
            save.reset();
          }
        }}
      >
        {save.error && (
          <p role="alert" className="text-sm text-red-700">
            {save.error.message}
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
  const save = useSaveFloor();
  const { can } = useAuth();
  const canWrite = can("tables:write");
  const form = useForm<FloorFormValues>({
    resolver: zodResolver(floorSchema),
    values: {
      name: floor?.name ?? "",
      sortOrder: floor?.sortOrder ?? 0,
      isActive: floor?.isActive ?? true,
    },
  });
  const { errors } = form.formState;
  const submit = form.handleSubmit((values) => {
    if (!canWrite) return;
    save.mutate(
      floor
        ? { id: floor.id, body: { name: values.name, sortOrder: values.sortOrder } }
        : { body: values },
      {
        onSuccess: onClose,
        onError: (err) => {
          if (!applyServerErrors(err, form.setError))
            form.setError("root", { message: err.message });
        },
      },
    );
  });

  return (
    <Dialog
      open={open && canWrite}
      title={floor ? `Edit floor ${floor.name}` : "New floor"}
      onClose={onClose}
      size="sm"
      dismissible={!save.isPending}
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={save.isPending}>
            Cancel
          </Button>
          <Button type="submit" form="floor-form" loading={save.isPending} disabled={!canWrite}>
            {floor ? "Save" : "Create floor"}
          </Button>
        </>
      }
    >
      <form id="floor-form" onSubmit={submit} className="space-y-4" noValidate>
        {errors.root && (
          <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
            {errors.root.message}
          </p>
        )}
        <FormField label="Floor name" error={errors.name?.message} required>
          <Input autoFocus maxLength={60} placeholder="e.g. Terrace" {...form.register("name")} />
        </FormField>
        <FormField label="Sort order" error={errors.sortOrder?.message}>
          <Input
            type="number"
            min={0}
            max={10000}
            step={1}
            {...form.register("sortOrder", { valueAsNumber: true })}
          />
        </FormField>
        {floor ? (
          <p className="text-sm text-stone-500">
            Use {floor.isActive ? "Deactivate" : "Activate"} in the Floors view to change this
            floor’s status.
          </p>
        ) : (
          <Controller
            control={form.control}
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
