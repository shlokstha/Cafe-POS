import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { FormField, applyServerErrors } from "@/components/forms";
import { Button, Dialog, Input, Select, Switch } from "@/components/ui";
import { useSavePrinter } from "../hooks/use-printers";
import { printerSchema, type PrinterFormValues } from "../schemas/printer-schema";
import type { Printer } from "../types/printer.types";

export function PrinterDialog({
  printer,
  onClose,
}: {
  printer: Printer | null;
  onClose: () => void;
}) {
  const save = useSavePrinter();
  const form = useForm<PrinterFormValues>({
    resolver: zodResolver(printerSchema),
    defaultValues: {
      name: printer?.name ?? "",
      ipAddress: printer?.ipAddress ?? "",
      port: 9100,
      printerType: printer?.printerType ?? "EPSON",
      paperWidth: printer?.paperWidth ?? 80,
      isDefault: printer?.isDefault ?? false,
      isActive: printer?.isActive ?? true,
    },
  });
  const { errors } = form.formState;
  return (
    <Dialog
      open
      onClose={onClose}
      title={printer ? "Edit printer" : "Add network printer"}
      dismissible={!save.isPending}
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={save.isPending}>
            Cancel
          </Button>
          <Button type="submit" form="printer-form" loading={save.isPending}>
            Save printer
          </Button>
        </>
      }
    >
      <form
        id="printer-form"
        className="space-y-4"
        noValidate
        onSubmit={form.handleSubmit((body) =>
          save.mutate(
            { id: printer?.id, body },
            {
              onSuccess: () => {
                toast.success("Printer saved");
                onClose();
              },
              onError: (error) => {
                if (!applyServerErrors(error, form.setError))
                  form.setError("root", { message: error.message });
              },
            },
          ),
        )}
      >
        <fieldset disabled={save.isPending} className="space-y-4">
          <FormField label="Name" required error={errors.name?.message}>
            <Input autoFocus {...form.register("name")} />
          </FormField>
          <FormField
            label="Private IPv4 address"
            required
            error={errors.ipAddress?.message}
            hint="The backend must be on a network that can reach this printer."
          >
            <Input placeholder="192.168.1.20" {...form.register("ipAddress")} />
          </FormField>
          <FormField label="Port" hint="Direct network printing uses TCP port 9100 only.">
            <Input value="9100" readOnly />
          </FormField>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormField label="Printer type" error={errors.printerType?.message}>
              <Select {...form.register("printerType")}>
                <option value="EPSON">Epson (ESC/POS)</option>
                <option value="STAR">Star</option>
              </Select>
            </FormField>
            <FormField label="Paper width" error={errors.paperWidth?.message}>
              <Select {...form.register("paperWidth", { valueAsNumber: true })}>
                <option value={80}>80 mm</option>
                <option value={58}>58 mm</option>
              </Select>
            </FormField>
          </div>
          <Controller
            control={form.control}
            name="isDefault"
            render={({ field }) => (
              <Switch
                id="printer-default"
                checked={field.value}
                onCheckedChange={field.onChange}
                label="Default receipt printer"
              />
            )}
          />
          <Controller
            control={form.control}
            name="isActive"
            render={({ field }) => (
              <Switch
                id="printer-active"
                checked={field.value}
                onCheckedChange={field.onChange}
                label="Active"
                description="Turn off to remove from the receipt printer chooser."
              />
            )}
          />
          {errors.root?.message && (
            <p role="alert" className="text-sm text-red-600">
              {errors.root.message}
            </p>
          )}
        </fieldset>
      </form>
    </Dialog>
  );
}
