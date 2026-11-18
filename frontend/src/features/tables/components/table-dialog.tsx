import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { FormField, applyServerErrors } from "@/components/forms";
import { Button, Dialog, Input, Select, Switch } from "@/components/ui";
import { ErrorState } from "@/components/feedback/states";
import { useAuth } from "@/features/auth";
import { useFloors, useSaveTable } from "../hooks/use-tables";
import { tableSchema, type TableFormValues } from "../schemas/table-schema";
import type { RestaurantTable } from "../types/table.types";

export function TableDialog({
  open,
  table,
  onClose,
}: {
  open: boolean;
  table: RestaurantTable | null;
  onClose: () => void;
}) {
  const save = useSaveTable();
  const floors = useFloors(open);
  const { can } = useAuth();
  const canWrite = can("tables:write");
  const form = useForm<TableFormValues>({
    resolver: zodResolver(tableSchema),
    values: {
      name: table?.name ?? "",
      section: table?.section ?? "",
      capacity: table?.capacity ?? 4,
      sortOrder: table?.sortOrder ?? 0,
      isActive: table?.isActive ?? true,
    },
  });
  const { errors } = form.formState;

  const submit = form.handleSubmit(
    (values) =>
      canWrite &&
      save.mutate(
        { id: table?.id, body: { ...values, section: values.section || null } },
        {
          onSuccess: onClose,
          onError: (err) => {
            if (!applyServerErrors(err, form.setError))
              form.setError("root", { message: err.message });
          },
        },
      ),
  );

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={table ? `Edit table ${table.name}` : "New table"}
      size="sm"
      dismissible={!save.isPending}
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={save.isPending}>
            Cancel
          </Button>
          <Button
            type="submit"
            form="table-form"
            loading={save.isPending}
            disabled={!canWrite || floors.isLoading || !!floors.error}
          >
            {table ? "Save" : "Create table"}
          </Button>
        </>
      }
    >
      <form id="table-form" onSubmit={submit} className="space-y-4" noValidate>
        {errors.root && (
          <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
            {errors.root.message}
          </p>
        )}
        <FormField label="Name / number" error={errors.name?.message} required>
          <Input autoFocus placeholder="e.g. T7" {...form.register("name")} />
        </FormField>
        <Controller
          control={form.control}
          name="section"
          render={({ field }) => (
            <FormField
              label="Floor"
              error={errors.section?.message}
              hint="Manage floors in the Floors view. Unassigned tables have no floor."
            >
              <Select
                {...field}
                value={field.value ?? ""}
                disabled={floors.isLoading || !!floors.error}
              >
                <option value="">Unassigned</option>
                {floors.data
                  ?.filter((floor) => floor.isActive || floor.name === table?.section)
                  .map((floor) => (
                    <option key={floor.id} value={floor.name}>
                      {floor.name}
                      {!floor.isActive ? " · Inactive" : ""}
                    </option>
                  ))}
              </Select>
            </FormField>
          )}
        />
        {floors.isLoading && <p className="text-sm text-stone-500">Loading floors…</p>}
        {floors.error && <ErrorState error={floors.error} onRetry={() => void floors.refetch()} />}
        {table?.floorIsActive === false && (
          <p className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800">
            Inactive floor: this table is hidden from the POS even when the table is active.
          </p>
        )}
        <div className="grid grid-cols-2 gap-4">
          <FormField label="Seats" error={errors.capacity?.message} required>
            <Input type="number" min={1} {...form.register("capacity", { valueAsNumber: true })} />
          </FormField>
          <FormField label="Sort order" error={errors.sortOrder?.message}>
            <Input type="number" min={0} {...form.register("sortOrder", { valueAsNumber: true })} />
          </FormField>
        </div>
        <Controller
          control={form.control}
          name="isActive"
          render={({ field }) => (
            <Switch
              id="table-active"
              checked={field.value}
              onCheckedChange={field.onChange}
              label="Active"
              description="Inactive tables are hidden from the POS"
            />
          )}
        />
      </form>
    </Dialog>
  );
}
