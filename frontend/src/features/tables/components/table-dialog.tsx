import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { FormField, applyServerErrors } from "@/components/forms";
import { Button, Dialog, Input, Switch } from "@/components/ui";
import { useSaveTable, useTableSections } from "../hooks/use-tables";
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
  const sections = useTableSections();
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

  const submit = form.handleSubmit((values) =>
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
          <Button type="submit" form="table-form" loading={save.isPending}>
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
        <FormField
          label="Section"
          error={errors.section?.message}
          hint="Group tables by floor or area"
        >
          <Input list="table-sections" placeholder="e.g. Indoor" {...form.register("section")} />
        </FormField>
        <datalist id="table-sections">
          {sections.data?.map((s) => (
            <option key={s} value={s} />
          ))}
        </datalist>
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
